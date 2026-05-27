import React, { useState, useRef } from 'react';
import { ProductionRow, ShiftType, OrderOfProduction } from '../types';
import { MACHINES } from '../data/initialData';
import { getProductionCSVTemplate } from '../data/initialProduction';
import { 
  Upload, 
  Download, 
  Trash2, 
  Edit3, 
  Plus, 
  LayoutGrid, 
  Calendar, 
  TrendingUp, 
  Clock, 
  Activity, 
  Percent, 
  AlertTriangle, 
  ArrowRight,
  Database,
  FileSpreadsheet,
  Check,
  X,
  RefreshCw,
  Info,
  Layers,
  Settings,
  Flame,
  CheckCircle2,
  FileText,
  Sliders,
  ChevronRight,
  Calculator,
  Search,
  ClipboardList
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';

interface ProductionTabProps {
  productionData: ProductionRow[];
  dates: string[];
  onUpdateProductionData: (updated: ProductionRow[]) => void;
  onRestoreSampleData: () => void;
  ops: OrderOfProduction[];
  onUpdateOps: (updated: OrderOfProduction[]) => void;
}

export default function ProductionTab({
  productionData,
  dates,
  onUpdateProductionData,
  onRestoreSampleData,
  ops,
  onUpdateOps
}: ProductionTabProps) {
  
  // Navigation inside ProductionTab
  const [productionSubTab, setProductionSubTab] = useState<'monitor' | 'planning_ops' | 'weekly_checklist'>('monitor');

  // Staging area for "Power Query" Transformation of uploaded data
  const [stagingRows, setStagingRows] = useState<ProductionRow[]>([]);
  const [isStagingExpanded, setIsStagingExpanded] = useState(true);

  // Power Query bulk translation tools state
  const [bulkOP, setBulkOP] = useState<string>('');
  const [bulkDate, setBulkDate] = useState<string>('');
  const [bulkShift, setBulkShift] = useState<ShiftType>('Diurno');
  const [bulkAdjustment, setBulkAdjustment] = useState<string>('1.0');

  // Interactive standard-time meta calculator
  const [calcOP, setCalcOP] = useState<string>(ops[0]?.opNumber || 'OP-1001');
  const [calcHours, setCalcHours] = useState<number>(8.0);
  const [calcCalculatedMeta, setCalcCalculatedMeta] = useState<number>(9000);

  // View state helpers
  const [dragActive, setDragActive] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Staging area for uploaded OP Excel (27 columns)
  const [opStagingRows, setOpStagingRows] = useState<OrderOfProduction[]>([]);
  const [opDragActive, setOpDragActive] = useState(false);
  const opFileInputRef = useRef<HTMLInputElement>(null);
  
  // Editing individual rows in Committed Database
  const [editingLiveRow, setEditingLiveRow] = useState<ProductionRow | null>(null);
  const [showAddLiveModal, setShowAddLiveModal] = useState(false);
  
  // Creating OP / standard time form
  const [showAddOPModal, setShowAddOPModal] = useState(false);
  const [newOPNumber, setNewOPNumber] = useState('');
  const [newOPClient, setNewOPClient] = useState('');
  const [newOPGarment, setNewOPGarment] = useState('');
  const [newOPStandardTime, setNewOPStandardTime] = useState(3.5); // standard seconds
  const [newOPTarget, setNewOPTarget] = useState(4000);
  const [newOPMachine, setNewOPMachine] = useState('m1');
  const [newOPStartupTime, setNewOPStartupTime] = useState(0);

  // Committed Table filters
  const [selectedMachineFilter, setSelectedMachineFilter] = useState<string>('all');
  const [selectedShiftFilter, setSelectedShiftFilter] = useState<string>('all');

  // Input states for Add/Edit Production Row Form
  const [formDate, setFormDate] = useState(dates[0] || '2026-05-19');
  const [formShift, setFormShift] = useState<ShiftType>('Diurno');
  const [formMachine, setFormMachine] = useState('m1');
  const [formOP, setFormOP] = useState('OP-1001');
  const [formTarget, setFormTarget] = useState(3500);
  const [formActual, setFormActual] = useState(3300);
  const [formDefects, setFormDefects] = useState(45);
  const [formSeconds, setFormSeconds] = useState(0);
  const [formHours, setFormHours] = useState(8.0);

  // --- NEW WORKSPACE STATES (REQUIREMENTS 1 & 2) ---
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('all');
  
  // --- NEW STATES FOR REGISTRATION PAGE SIZE & SEARCH ---
  const [pageSize, setPageSize] = useState<number | 'all'>(4);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [searchOPFilter, setSearchOPFilter] = useState<string>('');
  
  // --- NEW OP SCHEDULER AUTOCOMPLETE SEARCH STATES ---
  const [schedulerSearchText, setSchedulerSearchText] = useState<string>(ops[0]?.opNumber || '');
  const [showSchedulerOPDropdown, setShowSchedulerOPDropdown] = useState<boolean>(false);
  
  // Inline editing state for OPs
  const [editingOpId, setEditingOpId] = useState<string | null>(null);
  const [editingStdTime, setEditingStdTime] = useState<string>('0');
  const [editingStartup, setEditingStartup] = useState<number>(0);
  const [editingQty, setEditingQty] = useState<number>(0);

  // Date range filters for Avance Productivo
  const [startDateFilter, setStartDateFilter] = useState<string>(dates[0] || '2026-05-18');
  const [endDateFilter, setEndDateFilter] = useState<string>(dates[dates.length - 1] || '2026-05-24');
  const [focusDate, setFocusDate] = useState<string>(dates[0] || '2026-05-18');
  const [activeShiftView, setActiveShiftView] = useState<ShiftType>('Diurno');

  // New states for wiping whole databases with double-click/validation states
  const [confirmWipeOps, setConfirmWipeOps] = useState(false);
  const [confirmWipeProd, setConfirmWipeProd] = useState(false);

  // Operarios Panel selections
  const [operStyleDate, setOperStyleDate] = useState<string>(dates[0] || '2026-05-18');
  const [operStyleMachine, setOperStyleMachine] = useState<string>('m1');
  const [operStyleShift, setOperStyleShift] = useState<ShiftType>('Diurno');

  // Inputs for OPs scheduling per row
  const [selectedOPDates, setSelectedOPDates] = useState<{ [opKey: string]: string }>({});
  const [selectedOPMachines, setSelectedOPMachines] = useState<{ [opKey: string]: string }>({});
  const [selectedOPShifts, setSelectedOPShifts] = useState<{ [opKey: string]: ShiftType }>({});

  // NEW OP SCHEDULER SIDEBAR FORM STATES (REPLACING CALCULATOR)
  const [schedulerDate, setSchedulerDate] = useState<string>(dates[0] || '2026-05-18');
  const [schedulerMachineId, setSchedulerMachineId] = useState<string>('m1');
  const [schedulerShift, setSchedulerShift] = useState<ShiftType>('Diurno');
  const [schedulerOP, setSchedulerOP] = useState<string>(ops[0]?.opNumber || '');
  const [schedulerCombo, setSchedulerCombo] = useState<string>(ops[0]?.combo || '');
  const [schedulerQty, setSchedulerQty] = useState<number>(0);
  const [schedulerIncludeStartup, setSchedulerIncludeStartup] = useState<boolean>(true);
  const [schedulerMinutes, setSchedulerMinutes] = useState<number>(240);

  const handleSchedulerOPChange = (opNum: string, comboVal?: string) => {
    const finalCombo = comboVal || '';
    setSchedulerOP(opNum);
    setSchedulerCombo(finalCombo);
    setSchedulerSearchText(opNum);
    const matched = ops.find(o => o.opNumber === opNum && (o.combo || '') === finalCombo);
    if (matched) {
      const programmed = productionData
        .filter(p => p.opNumber === opNum && (p.combo || '') === finalCombo)
        .reduce((sum, p) => sum + p.targetQty, 0);
      const pending = Math.max(0, matched.targetQty - programmed);
      setSchedulerQty(pending);
      const startup = schedulerIncludeStartup ? (matched.startupMinutes || 0) : 0;
      const estMin = Math.round(pending * matched.standardTime + startup);
      setSchedulerMinutes(estMin);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Utility to obtain standard expected meta
  const calculateStandardMeta = (opNum: string, hoursActive: number): number => {
    const matchedOP = ops.find(o => o.opNumber === opNum);
    if (!matchedOP) return 3000;
    // Standard minutes per piece. 1 hour = 60 minutes.
    // Garments per hour = 60 / minutesPerPiece
    // Meta for H hours = H * (60 / minutesPerPiece)
    const garmentsPerHour = 60 / matchedOP.standardTime;
    return Math.round(hoursActive * garmentsPerHour);
  };

  // Sync scheduling OP when ops list changes or is empty, calculating pending qty
  React.useEffect(() => {
    if (ops.length > 0 && !schedulerOP) {
      const firstOP = ops[0].opNumber;
      const firstCombo = ops[0].combo || '';
      setSchedulerOP(firstOP);
      setSchedulerCombo(firstCombo);
      setSchedulerSearchText(firstOP);
      const programmed = productionData
        .filter(p => p.opNumber === firstOP && (p.combo || '') === firstCombo)
        .reduce((sum, p) => sum + p.targetQty, 0);
      const pending = Math.max(0, ops[0].targetQty - programmed);
      setSchedulerQty(pending);
      const startup = schedulerIncludeStartup ? (ops[0].startupMinutes || 0) : 0;
      const estMin = Math.round(pending * ops[0].standardTime + startup);
      setSchedulerMinutes(estMin);
    }
  }, [ops, schedulerOP, schedulerCombo, productionData]);

  // Recalculate calculator state on change
  React.useEffect(() => {
    const calculated = calculateStandardMeta(calcOP, calcHours);
    setCalcCalculatedMeta(calculated);
  }, [calcOP, calcHours, ops]);

  // Parse Date Fuzzy
  const parseDateFuzzy = (val: any): string => {
    if (!val) return '';
    if (typeof val === 'number') {
      try {
        const date = new Date((val - 25569) * 86400 * 1000);
        return date.toISOString().split('T')[0];
      } catch (e) {}
    }
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    
    let matches = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (matches) {
      const day = matches[1].padStart(2, '0');
      const month = matches[2].padStart(2, '0');
      const year = matches[3];
      return `${year}-${month}-${day}`;
    }
    
    matches = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (matches) {
      const year = matches[1];
      const month = matches[2].padStart(2, '0');
      const day = matches[3].padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    try {
      const d = new Date(s);
      if (!isNaN(d.getTime())) {
        return d.toISOString().split('T')[0];
      }
    } catch (e) {}
    return s;
  };

  const mapMachineFuzzy = (val: any): string => {
    const s = String(val).toLowerCase().trim();
    if (s.includes('m1') || s.includes('pulpo 1') || s.includes('automático 1') || s.includes('challenger iii')) return 'm1';
    if (s.includes('m2') || s.includes('pulpo 2') || s.includes('automático 2') || s.includes('roq')) return 'm2';
    if (s.includes('m3') || s.includes('pulpo 3') || s.includes('automático 3') || s.includes('schenk')) return 'm3';
    if (s.includes('m4') || s.includes('pulpo 4') || s.includes('automático 4') || s.includes('challenger ii')) return 'm4';
    
    if (s.includes('1')) return 'm1';
    if (s.includes('2')) return 'm2';
    if (s.includes('3')) return 'm3';
    if (s.includes('4')) return 'm4';
    return 'm1';
  };

  // Convert uploaded rows to staging area for Power Query transformations
  const processUploadedRowsToStaging = (rows: any[]) => {
    try {
      if (!rows || rows.length === 0) {
        throw new Error('El archivo de datos está vacío o no se pudo parsear.');
      }

      const staging: ProductionRow[] = [];
      
      rows.forEach((row: any, index) => {
        const dateKey = Object.keys(row).find(k => /fecha|date|dia|día/i.test(k));
        const opKey = Object.keys(row).find(k => /op|orden|opnumber|orden_produccion/i.test(k));
        const shiftKey = Object.keys(row).find(k => /turno|shift|jornada/i.test(k));
        const machKey = Object.keys(row).find(k => /maquina|máquina|machine|pulpo/i.test(k));
        const targetKey = Object.keys(row).find(k => /meta|programado|programmed|target|objetivo|prendas_programadas/i.test(k));
        const actualKey = Object.keys(row).find(k => /impresa|impresas|produccion|producción|actual|printed|prendas_impresas/i.test(k));
        const defectKey = Object.keys(row).find(k => /merma|mermas|defectos|defects|error|errores/i.test(k));
        const hoursKey = Object.keys(row).find(k => /horas|hours|horas_activas|active_hours/i.test(k));

        const rawDate = dateKey ? row[dateKey] : dates[0] || '2026-05-19';
        const parsedDate = parseDateFuzzy(rawDate);
        
        let shiftStr = 'Diurno';
        if (shiftKey && row[shiftKey]) {
          const sVal = String(row[shiftKey]).toLowerCase();
          if (sVal.includes('noct') || sVal.includes('noche') || sVal.includes('night')) {
            shiftStr = 'Nocturno';
          }
        }

        const mId = machKey ? mapMachineFuzzy(row[machKey]) : 'm1';
        const rawOP = opKey ? String(row[opKey]).trim().toUpperCase() : 'OP-1001';
        
        const activeHoursVal = hoursKey ? Number(row[hoursKey]) || 8.0 : 8.0;
        
        // Auto calculate expected target qty from OP's standard times if not provided, or fetch uploaded
        const standardMeta = calculateStandardMeta(rawOP, activeHoursVal);
        const targetVal = targetKey ? Number(row[targetKey]) || standardMeta : standardMeta;
        
        const actualVal = actualKey ? Number(row[actualKey]) || 0 : 0;
        const defectsVal = defectKey ? Number(row[defectKey]) || 0 : 0;

        staging.push({
          id: `staging-${parsedDate}-${shiftStr}-${mId}-${index}-${Math.random().toString(36).substr(2, 4)}`,
          date: parsedDate,
          shiftType: shiftStr as ShiftType,
          machineId: mId,
          opNumber: rawOP,
          targetQty: targetVal,
          actualQty: actualVal,
          defectsQty: defectsVal,
          activeHours: activeHoursVal
        });
      });

      if (staging.length === 0) {
        throw new Error('No se encontraron registros de producción legibles en el archivo.');
      }

      setStagingRows(staging);
      setIsStagingExpanded(true);
      showSuccess(`¡Excel cargado en la bandeja de transformación (Power Query)! Encontradas ${staging.length} filas listas para corregir.`);
    } catch (err: any) {
      showError(err.message || 'Error al procesar archivo de datos.');
    }
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 6000);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg(null);
    setTimeout(() => setErrorMsg(null), 7000);
  };

  // Drag & drop file event managers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleParseFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleParseFile(e.target.files[0]);
    }
  };

  const handleParseFile = (file: File) => {
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
    const isCsv = file.name.endsWith('.csv');

    if (!isExcel && !isCsv) {
      showError("Por favor suba archivos válidos Excel (.xlsx, .xls) o CSV.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const bstr = e.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(sheet);
        processUploadedRowsToStaging(rawJson);
      } catch (err) {
        showError("No se pudo parsear el archivo Excel. Asegúrese que tenga formato correcto.");
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleParseOpFile = (file: File) => {
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (!isExcel) {
      showError("Por favor suba un archivo Excel (.xlsx, .xls) válido de 27 columnas.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const bstr = e.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Fetch absolute grids
        const rangeRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
        
        if (!rangeRows || rangeRows.length < 8) {
          throw new Error("El archivo no tiene el formato esperado de 27 columnas o no tiene suficientes filas (datos desde fila 8)");
        }

        const parsed: OrderOfProduction[] = [];

        // Row 8 is index 7
        for (let i = 7; i < rangeRows.length; i++) {
          const row = rangeRows[i];
          if (!row || row.length < 5) continue;

          // Column 21 is index 20
          const col21Val = row[20] !== undefined && row[20] !== null ? String(row[20]).trim() : '';
          
          if (col21Val.toUpperCase().includes('MAQ')) {
            // Cliente (Col 1 -> index 0)
            const client = row[0] !== undefined && row[0] !== null ? String(row[0]).trim() : 'Cliente Desconocido';
            
            // Marca (Col 2 -> index 1)
            const brand = row[1] !== undefined && row[1] !== null ? String(row[1]).trim() : 'Genérica';
            
            // Tipo (Col 3 -> index 2)
            const garmentType = row[2] !== undefined && row[2] !== null ? String(row[2]).trim() : 'Por Defecto';
            
            // AnioOP (Col 4 -> index 3)
            const yearOP = row[3] !== undefined && row[3] !== null ? String(row[3]).trim() : '2026';
            
            // Nro OP (Col 5 -> index 4)
            const opNumberVal = row[4] !== undefined && row[4] !== null ? String(row[4]).trim() : '';

            // Combo (Col 13 -> index 12)
            const combo = row[12] !== undefined && row[12] !== null ? String(row[12]).trim() : '';

            // Tipo de operación (Col 20 -> index 19)
            const operationType = row[19] !== undefined && row[19] !== null ? String(row[19]).trim() : '';

            // Mes de despacho (Col 18 -> index 17)
            let dispatchMonth = 'Sin definir';
            if (row[17] !== undefined && row[17] !== null) {
              const r17 = row[17];
              const monthsUpper = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
              if (r17 instanceof Date) {
                dispatchMonth = monthsUpper[r17.getMonth()];
              } else {
                const s = String(r17).trim();
                // Check if it matches DD/MM/YYYY or DD-MM-YYYY (or with single digit month/day)
                const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
                // Check if it matches YYYY-MM-DD or YYYY/MM/DD
                const ymdMatch = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);

                if (dmyMatch) {
                  const mIdx = parseInt(dmyMatch[2], 10) - 1;
                  dispatchMonth = mIdx >= 0 && mIdx <= 11 ? monthsUpper[mIdx] : s.toUpperCase();
                } else if (ymdMatch) {
                  const mIdx = parseInt(ymdMatch[2], 10) - 1;
                  dispatchMonth = mIdx >= 0 && mIdx <= 11 ? monthsUpper[mIdx] : s.toUpperCase();
                } else {
                  dispatchMonth = s.toUpperCase() || 'Sin definir';
                }
              }
            }

            // Cantidades (Col 14 -> index 13)
            const targetQtyValue = row[13] !== undefined && row[13] !== null ? parseFloat(String(row[13]).replace(/,/g, '')) : 0;

            // Tiempo estándar (Col 23 -> index 22)
            const standardTimeValue = row[22] !== undefined && row[22] !== null ? parseFloat(String(row[22])) : 3.0;

            // Minutos de arranque (Col 25 -> index 24)
            const startupMinutesValue = row[24] !== undefined && row[24] !== null ? parseFloat(String(row[24])) : 0;

            if (opNumberVal) {
              parsed.push({
                opNumber: opNumberVal.toUpperCase(),
                client,
                garmentType,
                standardTime: isNaN(standardTimeValue) || standardTimeValue <= 0 ? 3.0 : standardTimeValue,
                targetQty: isNaN(targetQtyValue) ? 0 : Math.round(targetQtyValue),
                createdDate: dates[0] || new Date().toISOString().split('T')[0],
                machineId: 'm1', // default default planned machine
                brand,
                yearOP,
                combo,
                operationType,
                startupMinutes: isNaN(startupMinutesValue) ? 0 : startupMinutesValue,
                dispatchMonth
              });
            }
          }
        }

        if (parsed.length === 0) {
          throw new Error("No se encontraron registros de producción que contengan 'MAQ' (columna 21) en la fila 8 en adelante.");
        }

        setOpStagingRows(parsed);
        showSuccess(`¡Excel de OPs procesado! Encontradas ${parsed.length} configuraciones de OPs aprobadas por "MAQ".`);
      } catch (err: any) {
        showError(err.message || 'Error al procesar el archivo Excel.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const commitOpStagingToLive = () => {
    if (opStagingRows.length === 0) {
      showError("No hay datos en la bandeja de OPs para cargar.");
      return;
    }
    
    const updatedOps = [...ops];
    let added = 0;
    let updated = 0;

    opStagingRows.forEach((stg) => {
      const matchIdx = updatedOps.findIndex(
        o => o.opNumber.toUpperCase() === stg.opNumber.toUpperCase() &&
             (o.combo === stg.combo || (!o.combo && !stg.combo))
      );
      if (matchIdx > -1) {
        updatedOps[matchIdx] = {
          ...updatedOps[matchIdx],
          ...stg
        };
        updated++;
      } else {
        updatedOps.push(stg);
        added++;
      }
    });

    onUpdateOps(updatedOps);
    setOpStagingRows([]);
    showSuccess(`¡Carga exitosa de planificación! Procesados ${updated} actualizaciones y creadas ${added} nuevas OPs.`);
  };

  const deleteOpStagingRow = (index: number) => {
    const updated = opStagingRows.filter((_, i) => i !== index);
    setOpStagingRows(updated);
    showSuccess("Registro temporal de OP removido.");
  };

  const clearOpStagingZone = () => {
    setOpStagingRows([]);
    showSuccess("Bandeja de OPs temporales limpia.");
  };

  const handleDownloadTemplate = () => {
    const data: any[][] = [
      ["SISTEMA DE PLANIFICACIÓN INDUSTRIAL - TEXTILES CAMONES", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ["INSTRUCCIONES: Esta plantilla tiene 27 columnas requeridas por el importador técnico.", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ["El sistema leerá los datos desde la FILA 8 en adelante (Indice 7 del archivo).", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ["Es requisito obligatorio colocar la palabra 'MAQ' o similar en la columna 21 (Columna U) para que la OP sea procesada.", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
      ["Formato Modelo de Importación de OPs:", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    ];

    // Row 7 (index 6): headers
    const row7 = Array(27).fill("");
    row7[0] = "CLIENTE (Col A)";
    row7[1] = "MARCA (Col B)";
    row7[2] = "PRENDA / TIPO (Col C)";
    row7[3] = "AÑO OP (Col D)";
    row7[4] = "NUM OP (Col E)";
    row7[12] = "COMBO (Col M)";
    row7[13] = "CANTIDAD OP (Col N)";
    row7[17] = "MES DESPACHO (Col R) [DD/MM/AAAA]";
    row7[19] = "TIPO DE OPERACIÓN (Col T)";
    row7[20] = "ESTADO/MAQUINA (Col U)"; // Must contain 'MAQ'
    row7[22] = "TIEMPO ESTÁNDAR SEG. (Col W)";
    row7[24] = "MINUTOS ARRANQUE (Col Y)";
    data.push(row7);

    // Row 8 (index 7): Excel row 1
    const row8 = Array(27).fill("");
    row8[0] = "TEXTILES CAMONES";
    row8[1] = "CAMONES SPORT";
    row8[2] = "Polo Pima Jersey S/G";
    row8[3] = "2026";
    row8[4] = "OP-1002";
    row8[12] = "Combo-A";
    row8[13] = 4500;
    row8[17] = "25/05/2026";
    row8[19] = "ESTAMPADO FRONT";
    row8[20] = "MAQ";
    row8[22] = 3.2;
    row8[24] = 15;
    data.push(row8);

    // Row 9 (index 8): Excel row 2
    const row9 = Array(27).fill("");
    row9[0] = "CLIENTE INTERNACIONAL";
    row9[1] = "ZIP ACTIVE";
    row9[2] = "Polera Con Gorro Algodón";
    row9[3] = "2026";
    row9[4] = "OP-5501";
    row9[12] = "Combo-X";
    row9[13] = 2800;
    row9[17] = "20/06/2026";
    row9[19] = "ESTAMPADO CENTRAL";
    row9[20] = "MAQ-02";
    row9[22] = 4.5;
    row9[24] = 25;
    data.push(row9);

    // Row 10 (index 9): Excel row 3
    const row10 = Array(27).fill("");
    row10[0] = "SAGA FALABELLA";
    row10[1] = "SYBILLA";
    row10[2] = "Legging Deportivo";
    row10[3] = "2026";
    row10[4] = "OP-2080";
    row10[12] = "Unico";
    row10[13] = 6000;
    row10[17] = "28/05/2026";
    row10[19] = "ESTAMPADO LATERAL";
    row10[20] = "MAQ";
    row10[22] = 2.8;
    row10[24] = 10;
    data.push(row10);

    // Construct XLSX workbook and trigger export
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Planilla_OPs_Camtex");
    
    // Set column widths
    const wscols = Array(27).fill({ wch: 10 });
    wscols[0] = { wch: 25 }; // Cliente
    wscols[1] = { wch: 18 }; // Marca
    wscols[2] = { wch: 25 }; // Prenda
    wscols[3] = { wch: 12 }; // Año
    wscols[4] = { wch: 14 }; // Nro OP
    wscols[12] = { wch: 12 }; // Combo
    wscols[13] = { wch: 16 }; // Cantidad
    wscols[17] = { wch: 18 }; // Mes despacho
    wscols[19] = { wch: 20 }; // Tipo operación
    wscols[20] = { wch: 18 }; // Estado/Maquina
    wscols[22] = { wch: 22 }; // Tiempo estandard
    wscols[24] = { wch: 18 }; // Minutos arranque
    ws['!cols'] = wscols;

    XLSX.writeFile(wb, "Plantilla_Planificacion_OPs_Camones.xlsx");
    showSuccess("¡Plantilla descargada! Úsela de guía para llenar sus datos y vuelva a subirla.");
  };

  // ⚡ Power Query Inline Transformation Controls
  const updateStagingRowField = (index: number, field: keyof ProductionRow, value: any) => {
    const updated = [...stagingRows];
    const row = { ...updated[index], [field]: value };
    
    // Auto calculate targetQty if OP or activeHours changes!
    if (field === 'opNumber' || field === 'activeHours') {
      row.targetQty = calculateStandardMeta(row.opNumber, Number(row.activeHours) || 8.0);
    }
    
    updated[index] = row;
    setStagingRows(updated);
  };

  const deleteStagingRow = (index: number) => {
    const updated = stagingRows.filter((_, i) => i !== index);
    setStagingRows(updated);
    showSuccess("Registro temporal removido de la bandeja de transformación.");
  };

  // ⚡ Power Query Bulk transformations (Tools)
  const applyBulkOP = () => {
    if (!bulkOP) {
      showError("Seleccione primero un OP para vincular.");
      return;
    }
    const updated = stagingRows.map(row => {
      const targetQty = calculateStandardMeta(bulkOP, row.activeHours);
      return {
        ...row,
        opNumber: bulkOP,
        targetQty
      };
    });
    setStagingRows(updated);
    showSuccess(`¡Bulk Action! Vinculados todos los registros de la bandeja al OP ${bulkOP} y metas re-calculadas.`);
  };

  const applyBulkDate = () => {
    if (!bulkDate) {
      showError("Defina una fecha primero.");
      return;
    }
    const updated = stagingRows.map(row => ({
      ...row,
      date: bulkDate
    }));
    setStagingRows(updated);
    showSuccess(`¡Bulk Action! Establecida la fecha ${bulkDate} para todas las filas temporales.`);
  };

  const applyBulkShift = () => {
    const updated = stagingRows.map(row => ({
      ...row,
      shiftType: bulkShift
    }));
    setStagingRows(updated);
    showSuccess(`¡Bulk Action! Modificado el turno de toda la bandeja a: ${bulkShift}.`);
  };

  const applyBulkAdjustmentFactor = () => {
    const factor = Number(bulkAdjustment);
    if (isNaN(factor) || factor <= 0) {
      showError("Ingrese un factor numérico válido.");
      return;
    }
    const updated = stagingRows.map(row => ({
      ...row,
      actualQty: Math.round(row.actualQty * factor)
    }));
    setStagingRows(updated);
    showSuccess(`¡Bulk Action! Se multiplicó la producción Real Impresa por un factor multiplicador de ${factor}x.`);
  };

  // committing transformed data to the Committed Live Database
  const commitStagingToLive = () => {
    if (stagingRows.length === 0) {
      showError("No hay datos en la bandeja de transformación para cargar.");
      return;
    }

    // Overwrite matching records by Date, Shift, and Machine in current DB to avoid duplicates!
    // Or append if no matching.
    const activeProduction = [...productionData];
    let inserted = 0;
    let updated = 0;

    stagingRows.forEach(stg => {
      const matchIndex = activeProduction.findIndex(
        live => live.date === stg.date && 
                live.shiftType === stg.shiftType && 
                live.machineId === stg.machineId
      );

      if (matchIndex > -1) {
        activeProduction[matchIndex] = {
          ...activeProduction[matchIndex],
          opNumber: stg.opNumber,
          targetQty: stg.targetQty,
          actualQty: stg.actualQty,
          defectsQty: stg.defectsQty,
          activeHours: stg.activeHours
        };
        updated++;
      } else {
        activeProduction.push({
          ...stg,
          id: `prod-${stg.date}-${stg.shiftType}-${stg.machineId}`
        });
        inserted++;
      }
    });

    onUpdateProductionData(activeProduction);
    setStagingRows([]); // clear staging!
    showSuccess(`¡Carga exitosa a Base de Datos! Procesadas ${updated} actualizaciones y creados ${inserted} registros nuevos.`);
  };

  const clearStagingZone = () => {
    setStagingRows([]);
    showSuccess("Bandeja de transformación limpia.");
  };

  // Adding new OP
  const handleAddOP = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOPNumber.trim()) {
      showError("Por favor ingrese el número de OP.");
      return;
    }
    if (ops.some(o => o.opNumber.toUpperCase() === newOPNumber.toUpperCase())) {
      showError("Ya existe una orden de producción con ese identificador.");
      return;
    }

    const newOP: OrderOfProduction = {
      opNumber: newOPNumber.trim().toUpperCase(),
      client: newOPClient.trim() || 'Corporación Genérica',
      garmentType: newOPGarment.trim() || 'Prenda Básica',
      standardTime: Number(newOPStandardTime) || 3.0,
      targetQty: Number(newOPTarget) || 3000,
      createdDate: dates[0] || '2026-05-18',
      machineId: newOPMachine,
      startupMinutes: Number(newOPStartupTime) || 0
    };

    onUpdateOps([...ops, newOP]);
    setShowAddOPModal(false);
    
    // Clear fields
    setNewOPNumber('');
    setNewOPClient('');
    setNewOPGarment('');
    setNewOPStandardTime(3.5);
    setNewOPTarget(4000);
    setNewOPStartupTime(0);
    showSuccess(`¡OP ${newOP.opNumber} creada exitosamente con tiempo estándar de ${newOP.standardTime}s!`);
  };

  const handleDeleteOP = (opNumber: string) => {
    if (ops.length <= 1) {
      showError("No puede eliminar la última OP, se requiere al menos un estándar base.");
      return;
    }
    const updated = ops.filter(o => o.opNumber !== opNumber);
    onUpdateOps(updated);

    // Al mismo tiempo, remover las programaciones en productionData para esta OP
    // Así se actualiza correctamente el contador de programación de minutos
    const updatedProd = productionData.filter(p => p.opNumber !== opNumber);
    onUpdateProductionData(updatedProd);

    showSuccess(`Orden de producción ${opNumber} y sus programaciones asociadas fueron removidas.`);
  };

  const handleWipeAllOps = () => {
    onUpdateOps([]);
    setConfirmWipeOps(false);
    showSuccess("Se han eliminado por completo todas las Órdenes de Producción (OP) de la planificación.");
  };

  const handleWipeAllProduction = () => {
    onUpdateProductionData([]);
    setConfirmWipeProd(false);
    showSuccess("Se ha eliminado por completo toda la programación de producción diaria registrada.");
  };

  // --- NEW BUSINESS METRIC HANDLERS ---
  const handleSaveOpEdits = (opNumber: string, combo: string | undefined, stdTime: number, startup: number, qty: number) => {
    // 1. Update ops specification
    const updatedOps = ops.map(o => {
      if (o.opNumber === opNumber && o.combo === combo) {
        return { ...o, standardTime: stdTime, startupMinutes: startup, targetQty: qty };
      }
      return o;
    });
    onUpdateOps(updatedOps);

    // 2. Retroactively update all scheduled occurrences in productionData (both activeHours and targets)
    const updatedProd = productionData.map(p => {
      if (p.opNumber === opNumber) {
        const calculatedHours = ((qty * stdTime) + startup) / 60;
        return {
          ...p,
          targetQty: qty,
          activeHours: parseFloat(calculatedHours.toFixed(3))
        };
      }
      return p;
    });
    onUpdateProductionData(updatedProd);

    setEditingOpId(null);
    showSuccess(`¡Especificación de OP ${opNumber} y sus programaciones actualizadas!`);
  };

  const handleScheduleOP = (opNumber: string, combo: string | undefined) => {
    const op = ops.find(o => o.opNumber === opNumber && o.combo === combo);
    if (!op) {
      showError("OP especificada no encontrada.");
      return;
    }

    const chosenDate = selectedOPDates[opNumber] || dates[0] || new Date().toISOString().split('T')[0];
    const chosenMachineId = selectedOPMachines[opNumber] || op.machineId || 'm1';
    const chosenShift = selectedOPShifts[opNumber] || 'Diurno';

    // Verify duplication
    const isDuplicate = productionData.some(
      p => p.date === chosenDate && 
           p.machineId === chosenMachineId && 
           p.shiftType === chosenShift && 
           p.opNumber === opNumber
    );

    if (isDuplicate) {
      showError(`La OP ${opNumber} ya se encuentra cargada para la máquina y turno elegidos en esa fecha.`);
      return;
    }

    // El tiempo total de producción será: "Cantidad de prendas * Tiempo Estándar + Arranque"
    // activeHours = (Cantidad * estándar_minutos) / 60 + (arranque_minutos) / 60
    const calculatedHours = ((op.targetQty * op.standardTime) + (op.startupMinutes || 0)) / 60;
    const calculatedMinutes = parseFloat((op.targetQty * op.standardTime + (op.startupMinutes || 0)).toFixed(1));

    const newRow: ProductionRow = {
      id: `prod-sch-${Date.now()}-${opNumber}`,
      date: chosenDate,
      shiftType: chosenShift,
      machineId: chosenMachineId,
      opNumber: opNumber,
      targetQty: op.targetQty,
      actualQty: 0,
      defectsQty: 0,
      activeHours: parseFloat(calculatedHours.toFixed(3)),
      completed: false,
      minutesUsed: Math.round(calculatedMinutes)
    };

    onUpdateProductionData([...productionData, newRow]);
    showSuccess(`¡OP ${opNumber} programada con éxito para el ${chosenDate} en el Pulpo ${chosenMachineId.toUpperCase()} (${chosenShift})!`);
  };

  const handleUpdateOperatorLog = (
    rowId: string, 
    completed: boolean, 
    actualQty: number, 
    defectsQty: number, 
    minutesUsed: number
  ) => {
    const activeHours = parseFloat((minutesUsed / 60).toFixed(3));
    
    const updated = productionData.map(r => {
      if (r.id === rowId) {
        return {
          ...r,
          completed,
          actualQty,
          defectsQty,
          minutesUsed,
          activeHours
        };
      }
      return r;
    });
    
    onUpdateProductionData(updated);
    showSuccess("¡Registro del operario guardado, se actualizaron los minutos del turno!");
  };

  const handleAddNewScheduleFromForm = () => {
    const activeOP = schedulerOP || ops[0]?.opNumber;
    const activeCombo = schedulerCombo || '';
    if (!activeOP) {
      showError("No hay OP registrada para programar. Primero cargue o cree una OP.");
      return;
    }

    const matched = ops.find(o => o.opNumber === activeOP && (o.combo || '') === activeCombo);
    if (!matched) {
      showError("La OP seleccionada no es válida.");
      return;
    }

    // Verify duplication checking OP and combo
    const isDuplicate = productionData.some(
      p => p.date === schedulerDate && 
           p.machineId === schedulerMachineId && 
           p.shiftType === schedulerShift && 
           p.opNumber === activeOP &&
           (p.combo || '') === activeCombo
    );

    if (isDuplicate) {
      showError(`La OP ${activeOP} ${activeCombo ? `(Combo: ${activeCombo})` : ''} ya se encuentra cargada para la máquina y turno elegidos en esa fecha.`);
      return;
    }

    const calculatedHours = parseFloat((schedulerMinutes / 60).toFixed(3));

    const newRow: ProductionRow = {
      id: `prod-sch-${Date.now()}-${activeOP}-${activeCombo}`,
      date: schedulerDate,
      shiftType: schedulerShift,
      machineId: schedulerMachineId,
      opNumber: activeOP,
      combo: activeCombo,
      targetQty: schedulerQty,
      actualQty: 0,
      defectsQty: 0,
      activeHours: calculatedHours,
      completed: false,
      minutesUsed: schedulerMinutes
    };

    onUpdateProductionData([...productionData, newRow]);
    showSuccess(`¡OP ${activeOP} programada con éxito para el ${schedulerDate} en ${schedulerMachineId.toUpperCase()} (${schedulerShift})!`);
  };

  const handleToggleCompleted = (row: ProductionRow) => {
    const updated = productionData.map((r) => {
      if (r.id === row.id) {
        const nextCompleted = !r.completed;
        return { 
          ...r, 
          completed: nextCompleted,
          actualQty: nextCompleted ? r.targetQty : 0
        };
      }
      return r;
    });
    onUpdateProductionData(updated);
  };

  const handleEditOPField = (opNumber: string, field: keyof OrderOfProduction, value: any) => {
    const updated = ops.map(op => {
      if (op.opNumber === opNumber) {
        return { ...op, [field]: value };
      }
      return op;
    });
    onUpdateOps(updated);
  };

  // Download template helper
  const triggerDownloadTemplate = () => {
    const templateContent = getProductionCSVTemplate();
    const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "plantilla_transformacion_estampado.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Computed live numbers
  const filteredProduction = productionData.filter((row) => {
    const matchesMach = selectedMachineFilter === 'all' || row.machineId === selectedMachineFilter;
    const matchesShift = selectedShiftFilter === 'all' || row.shiftType === selectedShiftFilter;
    const matchesDate = (!startDateFilter || row.date >= startDateFilter) && (!endDateFilter || row.date <= endDateFilter);
    return matchesMach && matchesShift && matchesDate;
  }).sort((a, b) => b.date.localeCompare(a.date));

  const totalLiveTarget = filteredProduction.reduce((acc, row) => acc + row.targetQty, 0);
  const totalLivePrinted = filteredProduction.reduce((acc, row) => acc + row.actualQty, 0);
  const totalLiveMermas = filteredProduction.reduce((acc, row) => acc + row.defectsQty, 0);
  const totalLiveHours = filteredProduction.reduce((acc, row) => acc + row.activeHours, 0);

  const averageEfficiency = totalLiveTarget > 0 ? (totalLivePrinted / totalLiveTarget) * 100 : 0;
  const averageMermaPercent = totalLivePrinted > 0 ? (totalLiveMermas / totalLivePrinted) * 100 : 0;
  const speedPerHour = totalLiveHours > 0 ? totalLivePrinted / totalLiveHours : 0;

  // Chart values
  const datesInRange = Array.from(new Set(filteredProduction.map(r => r.date))).sort();
  const chartData = datesInRange.map(dateStr => {
    const dayRows = filteredProduction.filter(r => r.date === dateStr);
    const target = dayRows.reduce((a, r) => a + r.targetQty, 0);
    const printed = dayRows.reduce((a, r) => a + r.actualQty, 0);
    const defects = dayRows.reduce((a, r) => a + r.defectsQty, 0);
    
    const dateParts = dateStr.split('-');
    const formattedLabel = `${dateParts[2]}/${dateParts[1]}`;

    return {
      name: formattedLabel,
      date: dateStr,
      Programado: target,
      Impreso: printed,
      Defectos: defects,
    };
  });

  // Handle manual live creation form submit
  const handleLiveFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formTarget <= 0 || formSeconds < 0 || formHours <= 0) {
      showError("Por favor, ingrese valores mayores a cero.");
      return;
    }

    if (editingLiveRow) {
      // update
      const updated = productionData.map(r => {
        if (r.id === editingLiveRow.id) {
          const isCompleted = r.completed || false;
          return {
            ...r,
            date: formDate,
            shiftType: formShift,
            machineId: formMachine,
            opNumber: formOP,
            targetQty: Number(formTarget),
            actualQty: isCompleted ? Number(formTarget) : 0,
            defectsQty: 0,
            secondsQty: Number(formSeconds),
            activeHours: Number(formHours)
          };
        }
        return r;
      });
      onUpdateProductionData(updated);
      showSuccess("Registro de producción modificado correctamente.");
    } else {
      // create
      const brandNew: ProductionRow = {
        id: `prod-${formDate}-${formShift}-${formMachine}`,
        date: formDate,
        shiftType: formShift,
        machineId: formMachine,
        opNumber: formOP,
        targetQty: Number(formTarget),
        actualQty: 0,
        defectsQty: 0,
        secondsQty: Number(formSeconds),
        activeHours: Number(formHours),
        completed: false
      };

      // avoid duplicate key insertion
      const exists = productionData.some(r => r.date === brandNew.date && r.shiftType === brandNew.shiftType && r.machineId === brandNew.machineId);
      if (exists) {
        showError(`Ya existe un reporte para el día ${brandNew.date}, turno ${brandNew.shiftType} en el pulpo seleccionado.`);
        return;
      }

      onUpdateProductionData([brandNew, ...productionData]);
      showSuccess("Registro de producción incorporado.");
    }
    setShowAddLiveModal(false);
  };

  const handleEditLiveClick = (row: ProductionRow) => {
    setEditingLiveRow(row);
    setFormDate(row.date);
    setFormShift(row.shiftType);
    setFormMachine(row.machineId);
    setFormOP(row.opNumber);
    setFormTarget(row.targetQty);
    setFormActual(row.actualQty);
    setFormDefects(row.defectsQty);
    setFormSeconds(row.secondsQty || 0);
    setFormHours(row.activeHours);
    setShowAddLiveModal(true);
  };

  const handleDeleteLiveClick = (id: string) => {
    const updated = productionData.filter(r => r.id !== id);
    onUpdateProductionData(updated);
    showSuccess("Registro eliminado de base de datos.");
  };

  const handleCreateLiveClick = () => {
    setEditingLiveRow(null);
    setFormDate(dates[0] || '2026-05-19');
    setFormShift('Diurno');
    setFormMachine('m1');
    setFormOP(ops[0]?.opNumber || 'OP-1001');
    setFormHours(8.0);
    // automatic calculation for target based on standard times
    const standard = calculateStandardMeta(ops[0]?.opNumber || 'OP-1001', 8.0);
    setFormTarget(standard);
    setFormActual(Math.round(standard * 0.94));
    setFormDefects(Math.round(standard * 0.012));
    setShowAddLiveModal(true);
  };

  // Re-run standard autocalculation if OP or Hours changes inside live manual form
  const handleLiveFormOPChangeForTarget = (opNumber: string) => {
    setFormOP(opNumber);
    const standard = calculateStandardMeta(opNumber, formHours);
    setFormTarget(standard);
  };

  const handleLiveFormHoursChangeForTarget = (hoursValue: number) => {
    setFormHours(hoursValue);
    const standard = calculateStandardMeta(formOP, hoursValue);
    setFormTarget(standard);
  };

  return (
    <div className="space-y-6">
      
      {/* Visual Header & Tab Selection for Sub-windows */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight font-display flex items-center gap-2">
            <span className="w-2.5 h-6 bg-teal-600 rounded-sm"></span>
            Control de Producción Inteligente (en Soles S/.)
          </h2>
          <p className="text-xs text-slate-400 font-medium">
            Gestione tiempos estándar por OP, cargue datos brutos y use la bandeja para transformar planillas antes de reportar.
          </p>
        </div>

        {/* 3 Sub-windows toggle switch */}
        <div className="bg-slate-100 p-1 rounded-xl flex flex-wrap gap-1 border border-slate-200 shadow-3xs self-start lg:self-center">
          <button
            onClick={() => setProductionSubTab('planning_ops')}
            className={`py-1.5 px-4 rounded-lg font-extrabold text-xs transition duration-200 cursor-pointer flex items-center gap-1.5 ${
              productionSubTab === 'planning_ops'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Programación Diaria</span>
          </button>
          
          <button
            onClick={() => setProductionSubTab('monitor')}
            className={`py-1.5 px-4 rounded-lg font-extrabold text-xs transition duration-200 cursor-pointer flex items-center gap-1.5 ${
              productionSubTab === 'monitor'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Avance Productivo</span>
          </button>

          <button
            onClick={() => setProductionSubTab('weekly_checklist')}
            className={`py-1.5 px-4 rounded-lg font-extrabold text-xs transition duration-200 cursor-pointer flex items-center gap-1.5 ${
              productionSubTab === 'weekly_checklist'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Checklist Semanal</span>
          </button>
        </div>
      </div>

      {/* Toast and feedback warnings */}
      <AnimatePresence>
        {successMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3.5 bg-emerald-50 border border-emerald-250 text-emerald-900 rounded-xl flex items-center gap-2 text-xs font-bold leading-none animate-fadeIn"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}

        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3.5 bg-rose-50 border border-rose-250 text-rose-900 rounded-xl flex items-center gap-2 text-xs font-bold leading-none animate-fadeIn"
          >
            <AlertTriangle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RENDER SUB-TAB 1: Planes por OP y Tiempos Estándar */}
      {productionSubTab === 'planning_ops' && (
        <div className="space-y-6">

          {/* EXCEL 27-COLUMN UPLOADER FOR PLANNING */}
          <div className="bg-white border border-slate-200/85 rounded-2xl shadow-3xs p-4 space-y-4 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  Importador de Planificación de OPs (Planilla Técnica de 27 Columnas)
                </h3>
                <p className="text-[10px] text-slate-455 font-semibold leading-tight mt-0.5">
                  Cargue la hoja técnica de control de diseños y OP. El sistema filtra las filas que contienen "MAQ" en la columna 21 y extrae los datos de ingeniería correspondientes.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[9.5px] uppercase py-2 px-3.5 rounded-xl cursor-pointer shadow-3xs transition shrink-0 select-none font-sans"
                title="Descargar planilla modelo con el formato de 27 columnas requerido por Textiles Camones"
              >
                <Download className="w-3.5 h-3.5 text-emerald-450 stroke-[2.5]" />
                <span>📥 Descargar Formato Modelo</span>
              </button>
            </div>

            <div 
              onDragEnter={(e) => { e.preventDefault(); setOpDragActive(true); }}
              onDragOver={(e) => { e.preventDefault(); setOpDragActive(true); }}
              onDragLeave={(e) => { e.preventDefault(); setOpDragActive(false); }}
              onDrop={(e) => {
                e.preventDefault();
                setOpDragActive(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  handleParseOpFile(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => opFileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition ${
                opDragActive 
                  ? 'border-emerald-500 bg-emerald-50/30' 
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
              }`}
            >
              <input 
                ref={opFileInputRef}
                type="file" 
                className="hidden" 
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleParseOpFile(e.target.files[0]);
                  }
                }}
                accept=".xlsx,.xls"
              />
              <div className="flex flex-col items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center mb-2">
                  <Upload className="w-5 h-5 text-emerald-600" />
                </div>
                <span className="text-xs font-bold text-slate-700 block">Suelte su Archivo de Planificación Excel de 27 Columnas Aquí</span>
                <span className="text-[10px] text-slate-400 font-semibold mt-1 max-w-xl mx-auto leading-relaxed">
                  Busca los datos a partir de la fila 8. Extrae: Cliente, Marca, Prenda/Tipo, Año OP, Nro OP, Combo, Cantidad de OP (filtrando MAQ en Col 21), Tiempo Estándar y Minutos de Arranque.
                </span>
              </div>
            </div>
          </div>

          {/* WORKBENCH FOR STAGED OPS */}
          {opStagingRows.length > 0 && (
            <div className="bg-amber-50/20 border-2 border-amber-500/30 rounded-2xl overflow-hidden shadow-3xs space-y-3.5 animate-fadeIn">
              <div className="bg-amber-600 p-4 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Sliders className="w-5 h-5 text-amber-200" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-xs tracking-wider uppercase font-display flex items-center gap-1.5">
                      Bandeja Power Query: Órdenes de Producción Importadas
                      <span className="bg-white/20 text-[9px] uppercase font-mono px-1.5 py-0.5 rounded-full font-black animate-pulse">
                        {opStagingRows.length} OPs Encontradas
                      </span>
                    </h3>
                    <p className="text-[10px] text-amber-100 font-medium mt-0.5">
                      Verifique que las cantidades extraídas y los tiempos estándar calculados sean correctos antes de guardarlos.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 text-[10px] font-bold select-none">
                  <button
                    onClick={clearOpStagingZone}
                    className="p-1 px-2.5 bg-amber-800 hover:bg-amber-900 border border-transparent rounded cursor-pointer flex items-center gap-1 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpiar bandeja</span>
                  </button>
                </div>
              </div>

              <div className="p-4 bg-white space-y-4">
                <div className="overflow-x-auto rounded-xl border border-amber-200/50 max-h-96">
                  <table className="w-full text-left border-collapse text-[11px] font-medium text-slate-705">
                    <thead>
                      <tr className="bg-amber-500/10 border-b border-amber-500/20 text-[9px] font-black uppercase text-amber-900 tracking-wider sticky top-0 bg-white">
                        <th className="p-2 w-10 text-center">N°</th>
                        <th className="p-2">Nro OP</th>
                        <th className="p-2">Cliente</th>
                        <th className="p-2">Marca</th>
                        <th className="p-2">Tipo / Prenda</th>
                        <th className="p-2">Combo</th>
                        <th className="p-2 text-center">Año</th>
                        <th className="p-2 text-right bg-amber-50/50">C. Pedido</th>
                        <th className="p-2 text-center bg-cyan-50">T. Estándar</th>
                        <th className="p-2 text-center text-slate-900">M. Arranque</th>
                        <th className="p-2 text-center w-12">Remover</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100">
                      {opStagingRows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-amber-50/10 transition">
                          <td className="p-2 text-center text-[10px] text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-2 font-black text-indigo-900 font-mono">{row.opNumber}</td>
                          <td className="p-2 font-semibold text-slate-800">{row.client}</td>
                          <td className="p-2 text-slate-500 font-medium">{row.brand || '---'}</td>
                          <td className="p-2 text-slate-600">{row.garmentType}</td>
                          <td className="p-2 font-semibold text-amber-900">{row.combo || '---'}</td>
                          <td className="p-2 text-center font-mono text-slate-500">{row.yearOP || '---'}</td>
                          <td className="p-2 text-right font-black text-indigo-950 font-mono bg-amber-50/10">
                            {row.targetQty.toLocaleString()} Pzs
                          </td>
                          <td className="p-2 text-center bg-cyan-50/10 font-black text-emerald-700 font-mono">
                            {row.standardTime} min
                          </td>
                          <td className="p-2 text-center font-bold text-slate-500 font-mono">
                            {row.startupMinutes || 0} min
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => deleteOpStagingRow(idx)}
                              className="p-1 hover:bg-rose-50 text-rose-600 rounded transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 rounded-xl bg-amber-100/10 border border-amber-200/50 p-3">
                  <div className="text-xs font-semibold text-amber-900 flex items-center gap-1.5 leading-normal">
                    <Sliders className="w-4.5 h-4.5 text-amber-600 flex-shrink-0 animate-bounce" />
                    <span>Las OPs coincidentes se actualizarán con los parámetros del Combo, y las nuevas OPs se darán de alta de inmediato.</span>
                  </div>

                  <button
                    onClick={commitOpStagingToLive}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-black py-2.5 px-6 rounded-xl hover:shadow-md shadow-xs text-xs tracking-wider uppercase transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4.5 h-4.5 stroke-[2.5]" />
                    <span>Confirmar y Guardar a Órdenes</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Active OPs & Standard times registry */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-3xs p-4 lg:col-span-2 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    Registro de Órdenes de Producción (OP) y Tiempos Estándar
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold leading-tight mt-0.5">
                    Establezca el tiempo estándar por pieza (en minutos) para calcular automáticamente las metas diarias correctas por pulpo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Search OP Input */}
                  <div className="relative text-[10px] font-bold">
                    <input
                      type="text"
                      placeholder="Buscar por OP, cliente o prenda..."
                      value={searchOPFilter}
                      onChange={(e) => {
                        setSearchOPFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2.5 py-1.5 text-[10px] text-indigo-900 font-bold focus:outline-indigo-500 w-44"
                    />
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Mes Filter */}
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    <span className="text-slate-400 uppercase">Mes:</span>
                    <select
                      value={selectedMonthFilter}
                      onChange={(e) => {
                        setSelectedMonthFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 px-2 text-[10px] text-slate-705 cursor-pointer font-bold focus:outline-indigo-500"
                    >
                      <option value="all">Todos</option>
                      {Array.from(new Set(ops.map(o => o.dispatchMonth).filter(Boolean))).map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>

                  {/* Page Size Filter */}
                  <div className="flex items-center gap-1 text-[10px] font-bold">
                    <span className="text-slate-400 uppercase">Items:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageSize(val === 'all' ? 'all' : Number(val));
                        setCurrentPage(1);
                      }}
                      className="bg-slate-50 border border-slate-205 rounded-lg p-1.5 px-2 text-[10px] text-slate-705 cursor-pointer font-bold focus:outline-indigo-500"
                    >
                      <option value={4}>4 items</option>
                      <option value={10}>10 items</option>
                      <option value={30}>30 items</option>
                      <option value={50}>50 items</option>
                      <option value="all">Ver Todos</option>
                    </select>
                  </div>

                  <button
                    onClick={() => setShowAddOPModal(true)}
                    className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-750 text-white text-[10px] font-extrabold px-3 py-1.5 rounded-lg shadow-3xs transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva OP</span>
                  </button>

                  {ops.length > 0 && (
                    <div className="relative inline-block text-[10px]">
                      {confirmWipeOps ? (
                        <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-100 p-1.5 rounded-xl animate-fadeIn">
                          <span className="text-[9px] font-black uppercase text-rose-800 tracking-tight shrink-0">¿Borrar {ops.length} OPs?</span>
                          <button
                            type="button"
                            onClick={handleWipeAllOps}
                            className="bg-rose-600 hover:bg-rose-700 text-white font-black px-2 py-1 rounded-lg cursor-pointer"
                          >
                            Sí, Borrar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmWipeOps(false)}
                            className="bg-slate-250 hover:bg-slate-300 text-slate-700 font-extrabold px-2 py-1 rounded-lg cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmWipeOps(true)}
                          className="flex items-center gap-1 bg-rose-50 border border-rose-200 hover:bg-rose-100/90 text-rose-700 font-extrabold px-3 py-1.5 rounded-lg shadow-3xs transition cursor-pointer select-none"
                          title="Eliminar por completo TODAS las OPs registradas"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Limpiar Todas</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-left border-collapse text-[11px] font-medium text-slate-600">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-150 text-[10px] uppercase font-bold text-slate-400">
                      <th className="p-3">OP Ref</th>
                      <th className="p-3">Cliente / Detalle Excel</th>
                      <th className="p-3 text-center">F. Despacho / Mes</th>
                      <th className="p-3">Prenda / Operación</th>
                      <th className="p-3 text-center bg-indigo-50/50 text-indigo-900 font-extrabold w-24">T.S (seg)</th>
                      <th className="p-3 text-center bg-indigo-50/50 text-indigo-900 font-extrabold w-24">Arranque (min)</th>
                      <th className="p-3 text-center">Velocidad (Pzs/Hr)</th>
                      <th className="p-3 text-right bg-slate-50/60 w-32">Cantidad de OP</th>
                      <th className="p-3 text-center w-36">Estatus Prog.</th>
                      <th className="p-3 text-right text-emerald-900 bg-emerald-50/45 font-extrabold">Minutos Producidos</th>
                      <th className="p-3 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filtered = ops.filter(op => {
                        const matchesMonth = selectedMonthFilter === 'all' || op.dispatchMonth === selectedMonthFilter;
                        const matchesSearch = op.opNumber.toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                              op.client.toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                              (op.brand || '').toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                              op.garmentType.toLowerCase().includes(searchOPFilter.toLowerCase());
                        return matchesMonth && matchesSearch;
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={11} className="p-8 text-center font-bold text-slate-400 text-xs bg-slate-50/50 animate-fadeIn">
                              No hay órdenes registradas que coincidan con los filtros.
                            </td>
                          </tr>
                        );
                      }

                      const totalPages = pageSize === 'all' ? 1 : Math.ceil(filtered.length / pageSize);
                      const activePage = Math.max(1, Math.min(currentPage, totalPages));
                      let displayedOps = filtered;
                      if (pageSize !== 'all') {
                        const startIdx = (activePage - 1) * pageSize;
                        displayedOps = filtered.slice(startIdx, startIdx + pageSize);
                      }

                      return displayedOps.map((op, idx) => {
                        const piecesPerHour = op.standardTime > 0 ? Math.round(60 / op.standardTime) : 0;
                        const minutesTS = op.standardTime * op.targetQty;
                        const totalMinComplete = minutesTS + (op.startupMinutes || 0);
                        
                        return (
                          <tr key={`${op.opNumber}-${op.combo || ''}-${idx}`} className="hover:bg-slate-50/70 transition">
                            <td className="p-3 font-semibold text-slate-800">
                              <span className="bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold block w-fit">
                                {op.opNumber}
                              </span>
                              {op.yearOP && (
                                <span className="text-[9px] text-slate-400 font-mono font-bold block mt-1">
                                  Año: {op.yearOP}
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-semibold">
                              <div className="font-bold text-slate-900">{op.client}</div>
                              {op.brand && (
                                <div className="text-[10px] text-slate-400 font-medium">
                                  Marca: <span className="font-semibold text-slate-600">{op.brand}</span> | Combo: <span className="font-semibold text-amber-700">{op.combo || 'N/A'}</span>
                                </div>
                              )}
                            </td>
                            <td className="p-3 text-center font-bold text-indigo-905 text-indigo-700">
                              <span className="bg-indigo-50/60 border border-indigo-100/40 text-[10px] px-2 py-0.5 rounded-md font-sans">
                                {op.dispatchMonth || 'Sin definir'}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="text-slate-650 font-medium">{op.garmentType}</div>
                              {op.operationType && (
                                <div className="text-[9px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-110 rounded px-1.5 py-0.5 w-fit mt-1">
                                  {op.operationType}
                                </div>
                              )}
                            </td>
                            {editingOpId === `${op.opNumber}-${op.combo || ''}` ? (
                              <>
                                <td className="p-3 text-center bg-indigo-50/25">
                                  <input
                                    type="number"
                                    step="any"
                                    value={editingStdTime}
                                    onChange={(e) => setEditingStdTime(e.target.value)}
                                    className="w-16 bg-white border border-indigo-300 ring-2 ring-indigo-500/20 rounded px-1.5 py-1 text-center font-bold text-indigo-950 text-xs font-mono focus:outline-none"
                                  />
                                </td>
                                <td className="p-3 text-center bg-indigo-50/25">
                                  <input
                                    type="number"
                                    step="1"
                                    min="0"
                                    value={editingStartup}
                                    onChange={(e) => setEditingStartup(Math.max(0, parseInt(e.target.value) || 0))}
                                    className="w-16 bg-white border border-indigo-300 ring-2 ring-indigo-500/20 rounded px-1.5 py-1 text-center font-bold text-indigo-950 text-xs font-mono focus:outline-none"
                                  />
                                </td>
                                <td className="p-2 text-center font-bold text-slate-400 font-mono">
                                  {Number(editingStdTime) > 0 ? Math.round(60 / Number(editingStdTime)) : 0} pzs/hr
                                </td>
                                <td className="p-3 bg-slate-50/30">
                                  <input
                                    type="number"
                                    step="1"
                                    min="1"
                                    value={editingQty}
                                    onChange={(e) => setEditingQty(Math.max(1, parseInt(e.target.value) || 1))}
                                    className="w-24 bg-white border border-indigo-300 ring-2 ring-indigo-500/20 rounded px-1.5 py-1 text-right font-bold text-indigo-950 text-xs font-mono focus:outline-none"
                                  />
                                </td>
                                {(() => {
                                  const programmedQty = productionData
                                    .filter(p => p.opNumber === op.opNumber && (p.combo || '') === (op.combo || ''))
                                    .reduce((sum, p) => sum + p.targetQty, 0);
                                  const percent = Math.min(100, Number(editingQty) > 0 ? Math.round((programmedQty / Number(editingQty)) * 100) : 0);
                                  
                                  let statusText = "Sin programar";
                                  let statusClass = "bg-slate-100 text-slate-600 border-slate-205";
                                  if (programmedQty >= Number(editingQty)) {
                                    statusText = "Programado";
                                    statusClass = "bg-emerald-50 border-emerald-100 text-emerald-700";
                                  } else if (programmedQty > 0) {
                                    statusText = "En proceso";
                                    statusClass = "bg-amber-50 border-amber-100 text-amber-700";
                                  }
                                  
                                  return (
                                    <td className="p-3 text-center bg-slate-50/5 select-none opacity-80">
                                      <div className="flex flex-col items-center gap-1">
                                        <div className="flex items-center gap-1 justify-center">
                                          <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded border uppercase leasing-none ${statusClass}`}>
                                            {statusText}
                                          </span>
                                          <span className="text-[10px] font-mono font-bold text-slate-600">
                                            {percent}%
                                          </span>
                                        </div>
                                        <span className="text-[8px] font-mono text-slate-400">
                                          {programmedQty.toLocaleString()} / {Number(editingQty).toLocaleString()} pzs
                                        </span>
                                      </div>
                                    </td>
                                  );
                                })()}
                                <td className="p-3 text-right bg-emerald-50/25 font-black font-mono text-emerald-800 text-xs border-r border-emerald-100/50">
                                  {((Number(editingStdTime) * Number(editingQty)) + Number(editingStartup)).toFixed(1)}{' '}
                                  <span className="text-[9px] font-normal text-slate-400">min</span>
                                </td>
                                <td className="p-3 text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      onClick={() => {
                                        const parsedStdTime = parseFloat(String(editingStdTime));
                                        if (isNaN(parsedStdTime) || parsedStdTime <= 0) {
                                          showError("El tiempo estándar debe ser un número válido mayor a 0.");
                                          return;
                                        }
                                        const updated = ops.map(item => {
                                          if (item.opNumber === op.opNumber && (item.combo || '') === (op.combo || '')) {
                                            return {
                                              ...item,
                                              standardTime: parsedStdTime,
                                              startupMinutes: Number(editingStartup),
                                              targetQty: Number(editingQty)
                                            };
                                          }
                                          return item;
                                        });
                                        onUpdateOps(updated);
                                        setEditingOpId(null);
                                        showSuccess(`¡OP ${op.opNumber} guardada con éxito!`);
                                      }}
                                      className="p-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-600 rounded-md transition cursor-pointer"
                                      title="Guardar cambios"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => setEditingOpId(null)}
                                      className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 rounded-md transition cursor-pointer"
                                      title="Cancelar"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="p-3 text-center bg-indigo-50/5 font-mono text-xs font-bold text-indigo-900">
                                  {parseFloat(op.standardTime.toFixed(4))} min
                                </td>
                                <td className="p-3 text-center bg-indigo-50/5 font-mono text-xs font-bold text-indigo-850 text-indigo-800">
                                  {op.startupMinutes || 0} min
                                </td>
                                <td className="p-3 text-center font-bold text-slate-500 font-mono">
                                  {piecesPerHour} pzs/hr
                                </td>
                                <td className="p-3 text-right text-slate-800 font-bold font-mono bg-slate-50/5">
                                  {op.targetQty.toLocaleString()}
                                </td>
                                {(() => {
                                  const programmedQty = productionData
                                    .filter(p => p.opNumber === op.opNumber && (p.combo || '') === (op.combo || ''))
                                    .reduce((sum, p) => sum + p.targetQty, 0);
                                  const percent = Math.min(100, op.targetQty > 0 ? Math.round((programmedQty / op.targetQty) * 100) : 0);
                                  
                                  let statusText = "Sin programar";
                                  let statusClass = "bg-slate-100 text-slate-600 border-slate-200";
                                  if (programmedQty >= op.targetQty) {
                                    statusText = "Programado";
                                    statusClass = "bg-emerald-50 border-emerald-100 text-emerald-700 font-extrabold";
                                  } else if (programmedQty > 0) {
                                    statusText = "En proceso";
                                    statusClass = "bg-amber-50 border-amber-100 text-amber-700 font-extrabold";
                                  }
                                  
                                  return (
                                    <td className="p-3 text-center">
                                      <div className="flex flex-col items-center gap-1">
                                        <div className="flex items-center gap-1.5 justify-center">
                                          <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border uppercase leading-tight font-sans ${statusClass}`}>
                                            {statusText}
                                          </span>
                                          <span className="text-[10px] font-mono font-black text-slate-700">
                                            {percent}%
                                          </span>
                                        </div>
                                        <span className="text-[9px] font-mono text-slate-400">
                                          {programmedQty.toLocaleString()} / {op.targetQty.toLocaleString()} pzs
                                        </span>
                                        {/* Progress bar */}
                                        <div className="w-24 bg-slate-100 h-1 rounded-full overflow-hidden border border-slate-205">
                                          <div 
                                            className={`h-full rounded-full transition-all duration-300 ${
                                              programmedQty >= op.targetQty ? 'bg-emerald-500' : 'bg-amber-500'
                                            }`}
                                            style={{ width: `${percent}%` }}
                                          />
                                        </div>
                                      </div>
                                    </td>
                                  );
                                })()}
                                <td className="p-3 text-right bg-emerald-50/10 font-bold font-mono text-emerald-800 text-xs border-r border-emerald-100/50">
                                  {totalMinComplete.toFixed(1)} <span className="text-[9px] font-normal text-slate-400">min</span>
                                </td>
                                <td className="p-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => {
                                        setEditingOpId(`${op.opNumber}-${op.combo || ''}`);
                                        setEditingStdTime(String(op.standardTime));
                                        setEditingStartup(op.startupMinutes || 0);
                                        setEditingQty(op.targetQty);
                                      }}
                                      className="p-1.5 hover:bg-slate-105 hover:border-slate-300 text-slate-605 border border-transparent rounded-lg transition shrink-0 cursor-pointer"
                                      title="Editar estándar de OP"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteOP(op.opNumber)}
                                      className="p-1.5 hover:bg-rose-50 border border-transparent hover:border-rose-100 text-rose-500 rounded-md transition cursor-pointer"
                                      title="Eliminar estándar OP"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              {(() => {
                const filtered = ops.filter(op => {
                  const matchesMonth = selectedMonthFilter === 'all' || op.dispatchMonth === selectedMonthFilter;
                  const matchesSearch = op.opNumber.toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                        op.client.toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                        (op.brand || '').toLowerCase().includes(searchOPFilter.toLowerCase()) ||
                                        op.garmentType.toLowerCase().includes(searchOPFilter.toLowerCase());
                  return matchesMonth && matchesSearch;
                });

                if (filtered.length === 0 || pageSize === 'all') return null;

                const totalPages = Math.ceil(filtered.length / pageSize);
                const activePage = Math.max(1, Math.min(currentPage, totalPages));
                const startIdx = (activePage - 1) * pageSize;
                const endIdx = Math.min(filtered.length, activePage * pageSize);

                if (totalPages <= 1) return null;

                return (
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500 animate-fadeIn">
                    <div>
                      Mostrando <span className="font-extrabold text-slate-805 text-slate-800">{startIdx + 1}</span> a{' '}
                      <span className="font-extrabold text-slate-805 text-slate-800">{endIdx}</span> de{' '}
                      <span className="font-extrabold text-slate-805 text-slate-800">{filtered.length}</span> órdenes
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={activePage === 1}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 hover:text-slate-800 disabled:opacity-45 disabled:hover:bg-slate-50 disabled:hover:text-slate-500 transition font-black cursor-pointer uppercase text-[9px] tracking-wider"
                      >
                        Anterior
                      </button>
                      <span className="font-mono text-slate-400 text-[10px]">
                        Pág {activePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={activePage === totalPages}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 hover:text-slate-800 disabled:opacity-45 disabled:hover:bg-slate-50 disabled:hover:text-slate-500 transition font-black cursor-pointer uppercase text-[9px] tracking-wider"
                      >
                        Siguiente
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

          {/* NEW SIDEBAR COMPONENT: PLANIFICADOR / PROGRAMADOR RÁPIDO DE OP A TURNO */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-3xs p-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  Programar OP en Turno Diario
                </h3>
                <p className="text-[10px] text-slate-400 font-semibold leading-tight mt-0.5">
                  Asigne una orden de producción específica a un día, máquina y turno indicando la cantidad y los minutos estimados.
                </p>
              </div>

              <div className="space-y-3">
                {/* 1. Date selection */}
                <div className="text-[11px] font-semibold space-y-1">
                  <label className="text-slate-400 uppercase tracking-widest block text-[9px]">Día / Fecha</label>
                  <input
                    type="date"
                    value={schedulerDate}
                    onChange={(e) => setSchedulerDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-bold text-slate-700 focus:outline-indigo-505 focus:bg-white cursor-pointer font-mono"
                  />
                </div>

                {/* 2 & 3. Machine and Shift (side by side) */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="text-[11px] font-semibold space-y-1">
                    <label className="text-slate-400 uppercase tracking-widest block text-[9px]">Máquina (Pulpo)</label>
                    <select
                      value={schedulerMachineId}
                      onChange={(e) => setSchedulerMachineId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-bold text-slate-700 focus:outline-indigo-505 focus:bg-white cursor-pointer"
                    >
                      {MACHINES.map(m => (
                        <option key={m.id} value={m.id}>{m.name.replace('Automático', 'Pulpo')}</option>
                      ))}
                    </select>
                  </div>

                  <div className="text-[11px] font-semibold space-y-1">
                    <label className="text-slate-400 uppercase tracking-widest block text-[9px]">Jornada / Turno</label>
                    <select
                      value={schedulerShift}
                      onChange={(e) => setSchedulerShift(e.target.value as ShiftType)}
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-bold text-slate-700 focus:outline-indigo-505 focus:bg-white cursor-pointer"
                    >
                      <option value="Diurno">☀️ Diurno</option>
                      <option value="Nocturno">🌙 Nocturno</option>
                    </select>
                  </div>
                </div>

                {/* 4. OP selection with Search Autocomplete */}
                <div className="text-[11px] font-semibold space-y-1 relative" id="scheduler-op-container">
                  <label className="text-slate-400 uppercase tracking-widest block text-[9px] flex justify-between items-center">
                    <span>Orden de Producción (OP)</span>
                    {schedulerOP && (
                      <span className="text-[9px] text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded font-black border border-indigo-150 font-mono">
                        Seleccionada: {schedulerOP}
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={schedulerSearchText}
                      onChange={(e) => {
                        setSchedulerSearchText(e.target.value);
                        setShowSchedulerOPDropdown(true);
                      }}
                      onFocus={() => setShowSchedulerOPDropdown(true)}
                      placeholder="Escriba OP, cliente o prenda..."
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 pr-8 rounded-xl font-black text-indigo-900 focus:outline-indigo-500 focus:bg-white text-xs"
                    />
                    {schedulerSearchText ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSchedulerSearchText('');
                          setSchedulerOP('');
                          setShowSchedulerOPDropdown(true);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Limpiar búsqueda"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>

                  {showSchedulerOPDropdown && (
                    <>
                      {/* Close overlay */}
                      <div 
                        className="fixed inset-0 z-40"
                        onClick={() => setShowSchedulerOPDropdown(false)}
                      />
                      <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-52 overflow-y-auto z-50 divide-y divide-slate-50">
                        {(() => {
                          const filtered = ops.filter(o => 
                            o.opNumber.toLowerCase().includes(schedulerSearchText.toLowerCase()) ||
                            o.client.toLowerCase().includes(schedulerSearchText.toLowerCase()) ||
                            (o.brand || '').toLowerCase().includes(schedulerSearchText.toLowerCase()) ||
                            o.garmentType.toLowerCase().includes(schedulerSearchText.toLowerCase())
                          );
                          
                          if (filtered.length === 0) {
                            return (
                              <div className="p-3 text-center text-slate-400 font-bold text-xs">
                                No se encontraron OPs coincidentes
                              </div>
                            );
                          }
                          
                          return filtered.map((o, idx) => {
                            const isSelected = schedulerOP === o.opNumber && (schedulerCombo || '') === (o.combo || '');
                            return (
                              <button
                                key={`${o.opNumber}-${o.combo || ''}-${idx}`}
                                type="button"
                                onClick={() => {
                                  handleSchedulerOPChange(o.opNumber, o.combo);
                                  setSchedulerSearchText(o.opNumber);
                                  setShowSchedulerOPDropdown(false);
                                }}
                                className={`w-full text-left p-2 px-3 hover:bg-slate-50 transition flex flex-col gap-0.5 cursor-pointer ${
                                  isSelected ? 'bg-indigo-50/70 border-l-2 border-indigo-600 font-bold' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-extrabold text-xs text-indigo-950 font-mono">{o.opNumber}</span>
                                  <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1 rounded font-mono">
                                    {o.standardTime} min | {o.startupMinutes || 0}m arr.
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-600 font-bold block truncate">{o.client}</div>
                                <div className="text-[9px] text-slate-500 font-medium truncate">
                                  Prenda: <span className="font-semibold text-slate-700">{o.garmentType}</span>
                                </div>
                                <div className="text-[9px] text-indigo-750 font-semibold truncate">
                                  Combo: <span className="font-extrabold text-indigo-900">{o.combo || 'Sin combo'}</span> | Cant. Total: <span className="font-black text-slate-800">{o.targetQty.toLocaleString()} pzs</span>
                                </div>
                              </button>
                            );
                          });
                        })()}
                      </div>
                    </>
                  )}
                </div>

                {/* Arrastrado Info Panel */}
                {(() => {
                  const currentSchedOP = ops.find(
                    o => o.opNumber === schedulerOP && (o.combo || '') === (schedulerCombo || '')
                  ) || ops.find(o => o.opNumber === schedulerOP) || ops[0];
                  if (!currentSchedOP) return null;

                  const programmedQty = productionData
                    .filter(p => p.opNumber === currentSchedOP.opNumber && (p.combo || '') === (currentSchedOP.combo || ''))
                    .reduce((sum, p) => sum + p.targetQty, 0);
                  const pendingQty = Math.max(0, currentSchedOP.targetQty - programmedQty);
                  const programmedPercent = Math.min(100, Math.round((programmedQty / currentSchedOP.targetQty) * 100));

                  return (
                    <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/50 border border-indigo-120 p-3 rounded-xl space-y-2.5 text-[11px]">
                      <div className="grid grid-cols-2 gap-2 text-slate-650 font-semibold">
                        <div>
                          <span className="block text-[8px] text-indigo-500 uppercase tracking-wider font-extrabold font-mono">Cliente</span>
                          <span className="font-extrabold text-slate-900 text-[11px] leading-tight block truncate" title={currentSchedOP.client}>
                            {currentSchedOP.client}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] text-purple-500 uppercase tracking-wider font-extrabold font-mono">Combo / SKU</span>
                          <span className="font-extrabold text-slate-900 text-[11px] block truncate" title={currentSchedOP.combo || 'Sin Combo'}>
                            {currentSchedOP.combo || 'Sin Combo'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-indigo-100/60 text-slate-650 font-semibold">
                        <div>
                          <span className="block text-[8px] text-sky-500 uppercase tracking-wider font-extrabold font-mono">T.S (Min)</span>
                          <span className="font-black text-indigo-900 text-[11px] font-mono">
                            {parseFloat(currentSchedOP.standardTime.toFixed(4))} min/pza
                          </span>
                        </div>
                        <div>
                          <span className="block text-[8px] text-emerald-500 uppercase tracking-wider font-extrabold font-mono">Cantidad Total OP</span>
                          <span className="font-black text-slate-900 text-[11px] font-mono">
                            {currentSchedOP.targetQty.toLocaleString()} pzs
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-indigo-100/60 space-y-1">
                        <div className="flex justify-between items-center text-[9px] font-extrabold uppercase tracking-wide">
                          <span className="text-slate-500 font-mono">Progreso de Programación</span>
                          <span className="text-indigo-600 font-mono">{programmedPercent}%</span>
                        </div>
                        
                        {/* Progress Bar */}
                        <div className="w-full bg-slate-205 h-2 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                            style={{ width: `${programmedPercent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1 gap-2">
                          <div className="text-[10px] text-slate-600">
                            Programado: <strong className="text-slate-800 font-mono">{programmedQty.toLocaleString()}</strong> pzs
                          </div>
                          <div className="text-[10px] text-indigo-950 flex items-center gap-1.5">
                            Pendiente: <strong className="text-indigo-800 font-mono">{pendingQty.toLocaleString()}</strong> pzs
                            {pendingQty > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSchedulerQty(pendingQty);
                                  const startup = schedulerIncludeStartup ? (currentSchedOP.startupMinutes || 0) : 0;
                                  setSchedulerMinutes(Math.round(pendingQty * currentSchedOP.standardTime + startup));
                                }}
                                className="bg-indigo-100 hover:bg-indigo-200 text-indigo-900 font-black px-1.5 py-0.5 rounded text-[8px] cursor-pointer uppercase transition active:scale-95"
                                title="Cargar cantidad pendiente restante"
                              >
                                Usar
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Option to omit standard startup minutes */}
                {(() => {
                  const currentSchedOP = ops.find(
                    o => o.opNumber === schedulerOP && (o.combo || '') === (schedulerCombo || '')
                  ) || ops.find(o => o.opNumber === schedulerOP) || ops[0];
                  if (!currentSchedOP) return null;
                  const startupMin = currentSchedOP.startupMinutes || 0;
                  return (
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 p-2 px-3 rounded-xl">
                      <input
                        type="checkbox"
                        id="scheduler-include-startup"
                        checked={schedulerIncludeStartup}
                        onChange={(e) => {
                          const nextChecked = e.target.checked;
                          setSchedulerIncludeStartup(nextChecked);
                          // Recalculate estimated minutes right away
                          const startup = nextChecked ? startupMin : 0;
                          setSchedulerMinutes(Math.round(schedulerQty * currentSchedOP.standardTime + startup));
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <label htmlFor="scheduler-include-startup" className="text-[11px] font-bold text-slate-700 select-none cursor-pointer flex items-center justify-between w-full">
                        <span>¿Lleva Arranque?</span>
                        <span className="text-[9px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-bold font-mono">
                          {schedulerIncludeStartup ? `Sí (+${startupMin} m)` : 'No (Ignorar arranque)'}
                        </span>
                      </label>
                    </div>
                  );
                })()}

                {/* 5 & 6. Qty (Editable) and Minutes (Auto-calculated / Read-only) */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="text-[11px] font-semibold space-y-1">
                    <label className="text-indigo-650 uppercase tracking-widest block text-[9px] font-black">Cantidad (Pzs)</label>
                    <input
                      type="number"
                      value={schedulerQty}
                      onChange={(e) => {
                        const newQty = Math.max(0, parseInt(e.target.value) || 0);
                        setSchedulerQty(newQty);
                        const matched = ops.find(
                          o => o.opNumber === schedulerOP && (o.combo || '') === (schedulerCombo || '')
                        ) || ops.find(o => o.opNumber === schedulerOP);
                        if (matched) {
                          const startup = schedulerIncludeStartup ? (matched.startupMinutes || 0) : 0;
                          const estMin = Math.round(newQty * matched.standardTime + startup);
                          setSchedulerMinutes(estMin);
                        } else {
                          setSchedulerMinutes(0);
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl font-bold text-slate-700 font-mono focus:outline-indigo-550 focus:bg-white"
                      placeholder="Ingrese cantidad..."
                    />
                  </div>

                  <div className="text-[11px] font-semibold space-y-1">
                    <label className="text-slate-400 uppercase tracking-widest block text-[9px]">Minutos Estimados</label>
                    <input
                      type="number"
                      value={schedulerMinutes}
                      readOnly
                      disabled
                      className="w-full bg-slate-100 border border-slate-200/80 p-2.5 rounded-xl font-bold text-slate-500 cursor-not-allowed font-mono focus:outline-none"
                    />
                  </div>
                </div>

                {/* Turno capacity breakdown and % allocation (660 minutes standard) */}
                {(() => {
                  const scheduledForShift = productionData.filter(
                    p => p.date === schedulerDate && 
                         p.machineId === schedulerMachineId && 
                         p.shiftType === schedulerShift
                  );
                  
                  const minutesAlreadyScheduled = scheduledForShift.reduce((acc, row) => {
                    return acc + (row.minutesUsed || Math.round(row.activeHours * 60));
                  }, 0);
                  
                  const currentContributingMinutes = schedulerMinutes || 0;
                  const totalProjectedMinutes = minutesAlreadyScheduled + currentContributingMinutes;
                  
                  const alreadyAllocatedPct = parseFloat(((minutesAlreadyScheduled / 660) * 100).toFixed(1));
                  const projectedAllocatedPct = parseFloat(((totalProjectedMinutes / 660) * 100).toFixed(1));

                  return (
                    <div className="bg-slate-50 border border-slate-200/60 p-3 rounded-xl space-y-3 mt-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] uppercase font-black tracking-wider text-slate-500">
                          Asignación del Turno (Estándar: 660 min)
                        </span>
                        <span className={`text-[10px] font-black font-mono px-1.5 py-0.5 rounded-md ${
                          totalProjectedMinutes > 660 
                            ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                            : totalProjectedMinutes === 660 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-250'
                        }`}>
                          {projectedAllocatedPct}% Asignado
                        </span>
                      </div>

                      {/* Progress bar visual */}
                      <div className="h-2.5 w-full bg-slate-200 rounded-lg overflow-hidden relative flex">
                        {/* Already allocated */}
                        {minutesAlreadyScheduled > 0 && (
                          <div 
                            style={{ width: `${Math.min(100, alreadyAllocatedPct)}%` }}
                            className="h-full bg-slate-400 transition-all duration-350"
                            title={`Ya programado: ${minutesAlreadyScheduled} min`}
                          />
                        )}
                        {/* Current adding */}
                        {currentContributingMinutes > 0 && (
                          <div 
                            style={{ width: `${Math.min(100 - alreadyAllocatedPct, (currentContributingMinutes / 660) * 100)}%` }}
                            className={`h-full opacity-90 transition-all duration-350 ${
                              totalProjectedMinutes > 660 ? 'bg-amber-500' : 'bg-indigo-600'
                            }`}
                            title={`Nueva asignación: ${currentContributingMinutes} min`}
                          />
                        )}
                        {/* Overload indicator */}
                        {totalProjectedMinutes > 660 && (
                          <div 
                            style={{ width: `${Math.min(100, ((totalProjectedMinutes - 660) / 660) * 100)}%` }}
                            className="h-full bg-rose-600 transition-all duration-350 animate-pulse"
                            title={`Sobrecarga: ${totalProjectedMinutes - 600} min`}
                          />
                        )}
                      </div>

                      {/* Details statistics */}
                      <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-mono leading-none">
                        <div className="bg-white border border-slate-150 p-1.5 rounded-lg flex flex-col justify-center shadow-3xs">
                          <span className="text-[7.5px] text-slate-400 font-bold uppercase block mb-0.5">Ya Programado</span>
                          <span className="font-extrabold text-slate-700">{minutesAlreadyScheduled} <span className="text-[8px] font-normal">min</span></span>
                        </div>
                        <div className="bg-white border border-slate-150 p-1.5 rounded-lg flex flex-col justify-center shadow-3xs">
                          <span className="text-[7.5px] text-indigo-505 font-bold uppercase block mb-0.5 text-indigo-600">Por Agregar</span>
                          <span className="font-extrabold text-indigo-700">+{currentContributingMinutes} <span className="text-[8px] font-normal">min</span></span>
                        </div>
                        <div className="bg-white border border-slate-150 p-1.5 rounded-lg flex flex-col justify-center shadow-3xs">
                          <span className="text-[7.5px] text-slate-500 font-bold uppercase block mb-0.5">Minutos Totales</span>
                          <span className={`font-black ${totalProjectedMinutes > 660 ? 'text-rose-600' : 'text-slate-900'}`}>
                            {totalProjectedMinutes} <span className="text-[7.5px] font-normal text-slate-400">/ 660</span>
                          </span>
                        </div>
                      </div>

                      {/* List of currently merged OP's in this shift */}
                      {scheduledForShift.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/60">
                          <span className="text-[8px] uppercase font-bold text-slate-400 block mb-1">
                            OPs en este turno ({scheduledForShift.length}):
                          </span>
                          <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                            {scheduledForShift.map((row, index) => (
                              <div 
                                key={row.id || index}
                                className="bg-white border border-slate-200 text-[9px] px-1.5 py-0.5 rounded font-mono font-bold flex items-center gap-1 text-slate-600 shadow-3xs"
                              >
                                <span className="font-black text-indigo-900">{row.opNumber}</span>
                                <span className="text-[8px] text-slate-400">({row.minutesUsed || Math.round(row.activeHours * 60)}m)</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Overload Alert Warning */}
                      {totalProjectedMinutes > 660 && (
                        <div className="p-2 bg-rose-50 border border-rose-100 rounded-lg text-[9.5px] leading-tight text-rose-800 font-bold flex items-center gap-1.5 animate-fadeIn">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                          <span>Alerta de sobrecarga: Se supera el estándar por +{totalProjectedMinutes - 660} min.</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-dashed border-slate-150">
              <button
                onClick={handleAddNewScheduleFromForm}
                className="w-full bg-indigo-600 hover:bg-indigo-750 text-white font-extrabold py-3 rounded-xl shadow-xs text-xs tracking-wider uppercase transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Programar en Turno</span>
              </button>
            </div>

          </div>

        </div>
      </div>
      )}

      {/* RENDER SUB-TAB 2: Monitoreo y Bandeja Power Query */}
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
                  Seleccione un día para visualizar y actualizar el avance de las 4 máquinas o diríjase a la pestaña "Checklist Semanal" para un control agrupado.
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
                      className={`flex flex-col items-center justify-center p-2 px-3 rounded-xl border transition cursor-pointer select-none min-w-[62px] ${
                        isSelected 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm font-bold scale-105' 
                          : 'bg-slate-50 border-slate-200 text-slate-605 hover:bg-slate-100/80 hover:text-slate-800'
                      }`}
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

          {/* 2. AVANCE DE LAS 4 MÁQUINAS SEPARADO POR MÁQUINA CON INTERRUPTOR DÍA/NOCHE */}
          <div className="bg-white border border-slate-205 p-5 rounded-2xl space-y-4 shadow-3xs">
            
            {/* Header del Avance con el selector Día / Noche para ahorrar espacio */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-100 pb-3 font-sans">
              <div>
                <h4 className="text-xs font-black uppercase text-indigo-950 tracking-wider">
                  Monitoreo de Máquinas Activas ({activeShiftView === 'Diurno' ? 'Día ☀️' : 'Noche 🌙'})
                </h4>
                <p className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider mt-0.5">
                  Visualización por máquina. Use el selector para alternar turnos y ahorrar espacio.
                </p>
              </div>

              {/* Selector interactivo de Día / Noche */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 w-full sm:w-auto shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => setActiveShiftView('Diurno')}
                  className={`flex-1 sm:flex-initial px-4 py-1.5 text-[10.5px] font-black rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeShiftView === 'Diurno'
                      ? 'bg-amber-500 text-white shadow-3xs'
                      : 'text-slate-605 hover:bg-slate-200/50 hover:text-slate-850'
                  }`}
                >
                  <span>☀️</span>
                  <span>Diurno (Día)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveShiftView('Nocturno')}
                  className={`flex-1 sm:flex-initial px-4 py-1.5 text-[10.5px] font-black rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeShiftView === 'Nocturno'
                      ? 'bg-slate-900 text-purple-400 shadow-3xs'
                      : 'text-slate-605 hover:bg-slate-200/50 hover:text-slate-850'
                  }`}
                >
                  <span>🌙</span>
                  <span>Nocturno (Noche)</span>
                </button>
              </div>
            </div>

            {/* Listado descriptivo separado por máquina */}
            <div className="space-y-4">
              {MACHINES.map((m) => {
                // Find all programmed OPs (rows) for this specific machine, date and shift type
                const matchingRows = productionData.filter(
                  p => p.date === focusDate && p.shiftType === activeShiftView && p.machineId === m.id
                );

                const hasRows = matchingRows.length > 0;

                return (
                  <div 
                    key={`${activeShiftView}-${m.id}`}
                    className="bg-slate-50/45 border border-slate-205 rounded-2xl p-4 transition-all hover:bg-slate-50/90 relative"
                    style={{ borderLeftWidth: '6px', borderLeftColor: m.color }}
                  >
                    {/* Tarjeta del contenedor de la máquina */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3.5 pb-2 border-b border-slate-200/50">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0 shadow-3xs" style={{ backgroundColor: m.color }} />
                        <h5 className="text-[11.5px] font-black uppercase tracking-wider" style={{ color: m.color }}>
                          {m.name}
                        </h5>
                        <span className="bg-slate-200 text-slate-700 text-[8.5px] font-black font-mono px-2 py-0.5 rounded-full select-none">
                          {matchingRows.length} {matchingRows.length === 1 ? 'OP' : 'OPs'}
                        </span>
                      </div>
                      
                      {!hasRows && (
                        <button
                          type="button"
                          onClick={() => {
                            setSchedulerDate(focusDate);
                            setSchedulerShift(activeShiftView);
                            setSchedulerMachineId(m.id);
                            setProductionSubTab('planning_ops');
                            showSuccess(`¡Elegido ${m.name} para Turno ${activeShiftView} el ${focusDate}!`);
                          }}
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-150 text-indigo-700 rounded-lg text-[9px] font-black uppercase cursor-pointer select-none transition tracking-wide shrink-0"
                        >
                          + Programar OP
                        </button>
                      )}
                      
                      {hasRows && (
                        <button
                          type="button"
                          onClick={() => {
                            setSchedulerDate(focusDate);
                            setSchedulerShift(activeShiftView);
                            setSchedulerMachineId(m.id);
                            setProductionSubTab('planning_ops');
                            showSuccess(`¡Agregar OP para ${m.name} en Turno ${activeShiftView}!`);
                          }}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[9px] font-black uppercase cursor-pointer select-none transition tracking-wide shrink-0 flex items-center gap-1 shadow-3xs"
                        >
                          <span>+ Agregar OP</span>
                        </button>
                      )}
                    </div>

                    {hasRows ? (
                      <div className="space-y-3">
                        {matchingRows.map((row) => {
                          const matchedOP = ops.find(o => o.opNumber === row.opNumber && (o.combo || '') === (row.combo || '')) || ops.find(o => o.opNumber === row.opNumber);
                          const efficiency = row.targetQty > 0 ? (row.actualQty / row.targetQty) * 100 : 0;
                          
                          // Config values
                          const ts = matchedOP ? matchedOP.standardTime : 3.5;
                          const startup = matchedOP ? (matchedOP.startupMinutes || 0) : 0;
                          
                          let colorTheme = "emerald";
                          if (efficiency < 80) colorTheme = "rose";
                          else if (efficiency < 90) colorTheme = "amber";

                          return (
                            <div 
                              key={row.id} 
                              className="bg-white border border-slate-200/90 rounded-xl p-3.5 hover:shadow-2xs transition flex flex-col lg:flex-row items-stretch justify-between gap-4 relative overflow-hidden"
                            >
                              {/* Left Block: Checkbox + Identificación */}
                              <div className="flex items-start gap-3 min-w-0 lg:w-1/4 shrink-0">
                                <div className="mt-0.5 shrink-0 select-none">
                                  <input
                                    type="checkbox"
                                    checked={row.completed || false}
                                    onChange={() => handleToggleCompleted(row)}
                                    className="w-4.5 h-4.5 text-emerald-600 border-slate-350 rounded focus:ring-emerald-500 cursor-pointer shadow-3xs"
                                    title="Marcar como Completado"
                                  />
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="bg-indigo-50 border border-indigo-150 text-indigo-808 text-[9px] font-black font-mono px-1.5 py-0.2 rounded shadow-3xs">
                                      {row.opNumber}
                                    </span>
                                    {row.combo && (
                                      <span className="bg-slate-100 border border-slate-205 text-slate-600 text-[8px] font-bold font-mono px-1 rounded truncate max-w-[80px]">
                                        {row.combo}
                                      </span>
                                    )}
                                  </div>

                                  <h6 className="text-[11.5px] font-black text-slate-900 truncate mt-1">
                                    {matchedOP?.client || 'Cliente Genérico'}
                                  </h6>
                                  <span className="text-[9.5px] text-slate-500 font-bold block truncate mt-0.5">
                                    Prenda: <span className="text-slate-850 font-black">{matchedOP?.garmentType || 'Prenda Básica'}</span>
                                  </span>
                                </div>
                              </div>

                              {/* Middle Block: Listado de Atributos Técnicos en un párrafo descriptivo con formato explícito */}
                              <div className="flex-1 min-w-0 text-[10.5px] text-slate-600 leading-relaxed bg-slate-50/60 p-3 rounded-lg border border-slate-200/50 flex flex-col justify-center">
                                <p className="mb-1.5">
                                  La orden <strong className="text-indigo-950 font-black">{row.opNumber}</strong> está programada con una meta de <strong className="text-slate-850 font-black">{row.targetQty.toLocaleString()} pzs</strong>. Registra un avance real impreso de <strong className="text-emerald-700 font-black font-mono">{row.actualQty.toLocaleString()} pzs</strong> y cuenta con <strong className="text-rose-700 font-black font-mono">{row.defectsQty.toLocaleString()} mermas</strong> reportadas.
                                </p>
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-bold text-[8.5px] text-slate-450 uppercase tracking-wider border-t border-slate-200/50 pt-1.5">
                                  <span>Tipo Prenda: <strong className="text-slate-700 font-sans">{matchedOP?.garmentType || 'N/A'}</strong></span>
                                  <span className="text-slate-300">•</span>
                                  <span>TS (Estándar): <strong className="text-indigo-600 font-mono">{ts.toFixed(4)} min</strong></span>
                                  <span className="text-slate-300">•</span>
                                  <span>Arranque: <strong className="text-indigo-600 font-mono">{startup} min</strong></span>
                                  <span className="text-slate-300">•</span>
                                  <span>Horas: <strong className="text-indigo-600 font-mono">{row.activeHours} hrs</strong></span>
                                </div>
                              </div>

                              {/* Right Block: Progress Visual, Efficiency indicators and De-program button */}
                              <div className="w-full lg:w-56 shrink-0 flex flex-col justify-between gap-3 text-right">
                                <div className="space-y-1 text-left lg:text-right">
                                  <div className="flex items-center justify-between text-[10px] font-black">
                                    <span className={`text-${colorTheme}-600 uppercase text-[9px] tracking-wider font-extrabold`}>
                                      {row.completed ? '✓ Hecho' : efficiency >= 100 ? 'Completado' : 'En Progreso'}
                                    </span>
                                    <span className="text-slate-750 font-mono">{efficiency.toFixed(1)}% Eficiencia</span>
                                  </div>
                                  <div className="w-full bg-slate-205 h-1.5 rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        colorTheme === 'rose' ? 'bg-rose-500' : colorTheme === 'amber' ? 'bg-amber-500' : 'bg-emerald-500'
                                      }`}
                                      style={{ width: `${Math.min(100, efficiency)}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="flex justify-between items-center lg:justify-end gap-2">
                                  {/* Edit hours/qty dynamically triggers via existing live edit if possible */}
                                  <button
                                    type="button"
                                    onClick={() => handleEditLiveClick(row)}
                                    className="p-1 px-2 text-indigo-600 hover:bg-indigo-50 border border-indigo-100 rounded-lg transition flex items-center gap-1 text-[9px] font-bold cursor-pointer bg-white shadow-3xs"
                                    title="Modificar reporte de OP"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Modificar</span>
                                  </button>
                                  
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLiveClick(row.id)}
                                    className="p-1 px-2 text-rose-500 hover:bg-rose-55 border border-rose-100 rounded-lg transition flex items-center gap-1 text-[9px] font-bold cursor-pointer bg-white shadow-3xs"
                                    title="Quitar programación de OP para este turno"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Quitar OP</span>
                                  </button>
                                </div>
                              </div>

                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-white/40 border border-dashed border-slate-300 p-5 rounded-xl flex flex-col items-center justify-center text-center gap-1.5 py-6 transition">
                        <div className="w-2 h-2 rounded-full opacity-45" style={{ backgroundColor: m.color }} />
                        <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest leading-none">
                          Sin Programación Activa
                        </div>
                        <p className="text-[9.5px] text-slate-400 font-bold block leading-relaxed max-w-sm">
                          No hay órdenes de producción programadas para {m.name} en el Turno {activeShiftView === 'Diurno' ? 'Diurno' : 'Nocturno'}.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      )}

      {/* RENDER SUB-TAB 3: Checklist General de Programación Semanal */}
      {productionSubTab === 'weekly_checklist' && (
        <div className="space-y-6 animate-fadeIn">

          {/* 3. TABLA GENERAL DE LOGS DE OPERACIÓN CON CHECKLIST DETALLADO DE TODO LO QUE VOY PROGRAMANDO */}
          <div className="bg-white rounded-2xl border border-slate-200/85 p-5 space-y-4 shadow-3xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 font-sans">
              <div>
                <h3 className="text-xs font-black uppercase text-indigo-950 tracking-wider flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-emerald-600" />
                  Checklist General de Programación Semanal
                </h3>
                <p className="text-[10.5px] text-slate-450 font-semibold mt-0.5 animate-fadeIn">
                  Gestione y audite el listado completo de OPs programadas para la semana, marque el estado de cumplimiento en el checklist e ingrese la cantidad de segundas.
                </p>
              </div>

              {/* Botones de acción general */}
              <div className="flex flex-wrap items-center gap-2 self-start">
                <button
                  onClick={handleCreateLiveClick}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black px-3.5 py-2 rounded-xl transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Registrar Reporte Extra</span>
                </button>

                {productionData.length > 0 && (
                  <div className="relative inline-block text-[10px]">
                    {confirmWipeProd ? (
                      <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-100 p-1.5 rounded-xl animate-fadeIn">
                        <span className="text-[9px] font-black uppercase text-rose-800 tracking-tight shrink-0">¿Borrar {productionData.length} reportes?</span>
                        <button
                          type="button"
                          onClick={handleWipeAllProduction}
                          className="bg-rose-600 hover:bg-rose-700 text-white font-black px-2 py-1 rounded-lg cursor-pointer"
                        >
                          Sí, Borrar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWipeProd(false)}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold px-2 py-1 rounded-lg cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmWipeProd(true)}
                        className="flex items-center gap-1 bg-rose-50 border border-rose-200 hover:bg-rose-100/90 text-rose-700 font-extrabold px-3 py-2 rounded-xl shadow-3xs transition cursor-pointer select-none"
                        title="Eliminar todos los reportes y programaciones guardadas"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Limpiar Registros</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* PANEL GRÁFICO DINÁMICO DE AVANCE (SEGÚN SELECCIÓN DE "HECHO" EN EL MONITOREO DE MÁQUINAS) */}
            <div className="font-sans border border-slate-200/80 rounded-2xl p-4 bg-slate-50/50 space-y-4 shadow-3xs">
              <div className="flex items-center justify-between border-b border-slate-200/50 pb-2.5">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase text-slate-800 tracking-wider">
                  <TrendingUp className="w-4 h-4 text-emerald-600 animate-pulse" />
                  <span>Avance Real del Cumplimiento de Programación (Estado "Hecho")</span>
                </div>
                <span className="bg-indigo-50 border border-indigo-150 text-indigo-808 font-black font-mono text-[9px] px-2 py-0.5 rounded-md select-none shadow-3xs uppercase">
                  Métricas Operativas
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Métricas e Indicadores de Resumen */}
                <div className="md:col-span-5 flex flex-col justify-between gap-3">
                  
                  {/* Tarjeta A: Cumplimiento OPs */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex flex-col justify-between hover:shadow-2xs transition">
                    <div className="flex justify-between items-start">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-450 block">Cumplimiento Ordenes (OPs)</span>
                      <span className="bg-emerald-50 text-emerald-700 text-[8.5px] font-black px-1.5 py-0.5 rounded">
                        {productionData.filter(p => p.completed).length} de {productionData.length} OPs
                      </span>
                    </div>
                    
                    <div className="mt-2.5 flex items-baseline gap-2.5">
                      <strong className="text-2xl font-black font-mono text-emerald-800 tracking-tight leading-none">
                        {(productionData.length > 0 ? (productionData.filter(p => p.completed).length / productionData.length) * 100 : 0).toFixed(1)}%
                      </strong>
                      <span className="text-[10px] text-slate-450 font-bold">de órdenes marcadas como Hechas</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200 mt-2.5">
                      <div 
                        className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${productionData.length > 0 ? (productionData.filter(p => p.completed).length / productionData.length) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                  {/* Tarjeta B: Cumplimiento Volumétrico (Piezas Totales) */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-3xs flex flex-col justify-between hover:shadow-2xs transition">
                    <div className="flex justify-between items-start">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-slate-450 block">Volumen de Producción Hecho</span>
                      <span className="bg-indigo-50 text-indigo-700 text-[8.5px] font-black px-1.5 py-0.5 rounded font-mono">
                        {productionData.filter(p => p.completed).reduce((sum, p) => sum + p.targetQty, 0).toLocaleString()} pzs / {productionData.reduce((sum, p) => sum + p.targetQty, 0).toLocaleString()} pzs
                      </span>
                    </div>
                    
                    <div className="mt-2.5 flex items-baseline gap-2.5">
                      <strong className="text-2xl font-black font-mono text-indigo-950 tracking-tight leading-none">
                        {(productionData.reduce((sum, p) => sum + p.targetQty, 0) > 0 ? (productionData.filter(p => p.completed).reduce((sum, p) => sum + p.targetQty, 0) / productionData.reduce((sum, p) => sum + p.targetQty, 0)) * 100 : 0).toFixed(1)}%
                      </strong>
                      <span className="text-[10px] text-slate-450 font-bold">del total de piezas programadas</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200 mt-2.5">
                      <div 
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                        style={{ width: `${productionData.reduce((sum, p) => sum + p.targetQty, 0) > 0 ? (productionData.filter(p => p.completed).reduce((sum, p) => sum + p.targetQty, 0) / productionData.reduce((sum, p) => sum + p.targetQty, 0)) * 100 : 0}%` }}
                      />
                    </div>
                  </div>

                </div>

                {/* Gráfico de Barras por Máquina de Cumplimiento de Piezas */}
                <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-3 shadow-3xs font-sans">
                  <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-450 mb-3 block text-center md:text-left">
                    Distribución de Carga de Prendas por Pulpo / Estado de Avance
                  </div>
                  
                  <div className="h-[155px] w-full text-[10px] font-bold">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={MACHINES.map(m => {
                          const machineRows = productionData.filter(p => p.machineId === m.id);
                          const completed = machineRows.filter(p => p.completed).reduce((sum, p) => sum + p.targetQty, 0);
                          const pending = machineRows.filter(p => !p.completed).reduce((sum, p) => sum + p.targetQty, 0);
                          return {
                            name: m.name.replace('Pulpo ', 'P. '),
                            'Hecho ✔': completed,
                            'Pendiente ⏳': pending,
                          };
                        })}
                        margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                          dataKey="name" 
                          stroke="#64748b" 
                          tickLine={false} 
                          axisLine={false}
                          tick={{ fontSize: 9, fontWeight: 800 }}
                        />
                        <YAxis 
                          stroke="#64748b" 
                          tickLine={false} 
                          axisLine={false}
                          tick={{ fontSize: 9, fontWeight: 700 }}
                          tickFormatter={(val) => val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}
                        />
                        <Tooltip
                          contentStyle={{ background: '#0f172a', borderRadius: '12px', border: 'none', color: '#fff' }}
                          labelStyle={{ fontSize: '10px', fontWeight: '900', color: '#f8fafc', textTransform: 'uppercase' }}
                          itemStyle={{ fontSize: '10.5px', color: '#a5f3fc', fontWeight: 'bold' }}
                          formatter={(value) => [`${value.toLocaleString()} unidades`, '']}
                        />
                        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '9px', fontWeight: 'bold' }} />
                        <Bar dataKey="Hecho ✔" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                        <Bar dataKey="Pendiente ⏳" stackId="a" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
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
                      <th className="p-3 text-right select-none text-indigo-905 font-display">Segundas</th>
                      <th className="p-3 text-right text-slate-800 font-sans">Eficiencia</th>
                      <th className="p-3 text-center w-20">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {filteredProduction.map((row) => {
                      const matchedMach = MACHINES.find(m => m.id === row.machineId);
                      const efficiency = row.completed ? 100 : 0;
                      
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
                            {ts} min
                          </td>

                          <td className="p-3 text-center font-mono font-bold text-slate-500 animate-fadeIn font-sans">
                            {startup} min
                          </td>

                          <td className="p-3 text-right font-display font-black font-mono text-slate-705">
                            {row.targetQty.toLocaleString()}
                          </td>

                          <td className="p-3 text-right font-black font-mono text-emerald-800 bg-emerald-50/20">
                            {(ts * row.targetQty).toFixed(1)} <span className="text-[9px] font-normal text-slate-400 font-sans">min</span>
                          </td>

                                                  <td className="p-3 text-right">
                            <input
                              type="number"
                              value={row.secondsQty || 0}
                              onChange={(e) => {
                                let val = Math.max(0, parseInt(e.target.value) || 0);
                                const updated = productionData.map(r => r.id === row.id ? { ...r, secondsQty: val } : r);
                                onUpdateProductionData(updated);
                              }}
                              className="border border-slate-205 bg-white rounded-lg p-1 text-right text-[11px] font-black font-display text-slate-900 w-16 focus:outline-indigo-505"
                            />
                          </td>

                          <td className="p-3 text-right font-black font-mono text-[10.5px]">
                            <span className={row.completed ? "text-emerald-700 font-extrabold bg-emerald-50 px-2 py-1 rounded-md" : "text-slate-400 bg-slate-50 px-2 py-1 rounded-md"}>
                              {row.completed ? '100%' : '0%'}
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
      {/* MODAL 1: CREATE OR EDIT INDIVIDUAL LIVE ROW DB */}
      <AnimatePresence>
        {showAddLiveModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setShowAddLiveModal(false)} />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-150 z-10 font-display"
            >
              <div className="p-4 border-b border-slate-155 bg-teal-950 text-white flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Database className="w-4.5 h-4.5 text-teal-400" />
                  <h3 className="font-extrabold text-xs uppercase tracking-wide">
                    {editingLiveRow ? 'Editar Reporte de Producción' : 'Registrar Reporte de Producción Manual'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddLiveModal(false)}
                  className="p-1 hover:bg-white/10 text-white/80 border border-white/20 rounded-lg cursor-pointer animate-fadeIn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleLiveFormSubmit} className="p-5 space-y-4 text-xs font-semibold">
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Fecha</label>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-700 font-bold focus:outline-teal-600 focus:bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Turno</label>
                    <select
                      value={formShift}
                      onChange={(e) => setFormShift(e.target.value as ShiftType)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-700 font-bold focus:outline-teal-600 focus:bg-white"
                    >
                      <option value="Diurno">Diurno</option>
                      <option value="Nocturno">Nocturno</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Pulpo Asignado</label>
                    <select
                      value={formMachine}
                      onChange={(e) => setFormMachine(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-700 font-bold focus:outline-teal-600 focus:bg-white"
                    >
                      {MACHINES.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Orden de Prod. (OP)</label>
                    <select
                      value={formOP}
                      onChange={(e) => handleLiveFormOPChangeForTarget(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-210 p-2 rounded-xl text-slate-700 font-bold focus:outline-teal-600 focus:bg-white"
                    >
                      {ops.map((o, idx) => (
                        <option key={`${o.opNumber}-${o.combo || ''}-${idx}`} value={o.opNumber}>{o.opNumber} ({o.standardTime} min)</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Horas Operación</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0.5}
                      max={12}
                      value={formHours}
                      onChange={(e) => handleLiveFormHoursChangeForTarget(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-700 font-display font-black focus:outline-teal-600"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Meta Programada (Prendas)</label>
                    <input
                      type="number"
                      value={formTarget}
                      onChange={(e) => setFormTarget(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-700 font-display font-black focus:outline-teal-600"
                      min={1}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1 font-display">Segundas (Prendas)</label>
                    <input
                      type="number"
                      value={formSeconds}
                      onChange={(e) => setFormSeconds(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-indigo-900 font-display font-black focus:outline-teal-600"
                      min={0}
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddLiveModal(false)}
                    className="py-2 px-4 bg-slate-100 hover:bg-slate-200 border border-slate-150 text-slate-655 rounded-xl transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="py-2 px-5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl transition cursor-pointer font-black"
                  >
                    Guardar Registro
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: CREATE NEW OP & STANDARD TIMES */}
      <AnimatePresence>
        {showAddOPModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="absolute inset-0" onClick={() => setShowAddOPModal(false)} />
            
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-150 z-10"
            >
              <div className="p-4 border-b border-indigo-900 bg-indigo-900 text-white flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Clock className="w-4.5 h-4.5 text-teal-400" />
                  <h3 className="font-extrabold text-xs uppercase tracking-wide font-display">
                    Añadir Orden de Producción (OP) y Su Estándar
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddOPModal(false)}
                  className="p-1 hover:bg-white/10 text-white/80 border border-white/20 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddOP} className="p-5 space-y-4 text-xs font-semibold">
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Número de OP (ID Único)</label>
                    <input
                      type="text"
                      placeholder="Ej. OP-1050"
                      value={newOPNumber}
                      onChange={(e) => setNewOPNumber(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-800 font-bold font-mono focus:outline-indigo-500 uppercase"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Nombre de Cliente</label>
                    <input
                      type="text"
                      placeholder="Ej. Marathon Perú"
                      value={newOPClient}
                      onChange={(e) => setNewOPClient(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-800 font-bold focus:outline-indigo-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Prenda / Detalle</label>
                    <input
                      type="text"
                      placeholder="Ej. Polos DryFit"
                      value={newOPGarment}
                      onChange={(e) => setNewOPGarment(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-800 font-bold focus:outline-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1 text-indigo-700 font-black">Tiempo Estándar (Segundos/Pieza)</label>
                    <input
                      type="number"
                      step="any"
                      min="0.0001"
                      max="60"
                      value={newOPStandardTime}
                      onChange={(e) => setNewOPStandardTime(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-indigo-900 font-display font-black focus:outline-indigo-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Cantidad Total Ordenada</label>
                    <input
                      type="number"
                      min="100"
                      max="100000"
                      value={newOPTarget}
                      onChange={(e) => setNewOPTarget(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-800 font-display font-black focus:outline-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-450 uppercase tracking-wider block mb-1">Pulpo Sugerido</label>
                    <select
                      value={newOPMachine}
                      onChange={(e) => setNewOPMachine(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-slate-800 font-bold focus:outline-indigo-500 bg-white"
                    >
                      {MACHINES.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-slate-450 uppercase tracking-wider block mb-1 text-indigo-700 font-black">Minutos de Arranque (Arranque)</label>
                  <input
                    type="number"
                    min="0"
                    max="480"
                    value={newOPStartupTime}
                    onChange={(e) => setNewOPStartupTime(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full bg-slate-50 border border-slate-205 p-2 rounded-xl text-indigo-900 font-display font-black focus:outline-indigo-500"
                    required
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddOPModal(false)}
                    className="py-2 px-4 bg-slate-100 hover:bg-slate-200 border border-slate-150 text-slate-655 rounded-xl transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="py-2 px-5 bg-indigo-950 bg-indigo-900 hover:bg-indigo-950 text-white rounded-xl transition cursor-pointer font-black"
                  >
                    Crear OP
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );

  // internal helper to edit rows in committed table
  function handleEditLiveRowClick(row: ProductionRow) {
    handleEditLiveClick(row);
  }
}
