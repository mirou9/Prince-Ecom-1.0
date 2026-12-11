/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Briefcase, 
  Search, 
  Plus, 
  Truck, 
  DollarSign, 
  Clock, 
  Smartphone, 
  AlertCircle,
  History,
  TrendingUp, 
  CheckCircle, 
  RotateCcw,
  SlidersHorizontal,
  ShieldCheck,
  User,
  Info,
  Settings,
  Users,
  BarChart3,
  UserPlus,
  StickyNote,
  Trash2,
  LogOut,
  Lock,
  Eye,
  EyeOff,
  Tag,
  Package,
  Phone,
  ToggleLeft,
  Pencil,
  X,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  FileJson,
  FileSpreadsheet,
  CheckSquare
} from 'lucide-react';

import { Invoice, OrderItem, OrderStatus, UserRole, Employee, EmployeePermissions } from './types';

const DEFAULT_EMPLOYEE_PERMISSIONS: EmployeePermissions = {
  accessSettings: false,
  allowResetApp: false,
  editInvoicesAndNotes: false,
  viewInvoiceNotes: false
};

const EMPLOYEE_PERMISSION_ITEMS: { key: keyof EmployeePermissions; label: string }[] = [
  { key: 'accessSettings', label: 'Autoriser la page Paramètres' },
  { key: 'allowResetApp', label: 'Autoriser la réinitialisation de l’app' },
  { key: 'editInvoicesAndNotes', label: 'Autoriser les modifications des factures et notes des factures' },
  { key: 'viewInvoiceNotes', label: 'Autoriser à voir les notes des factures' }
];
import { fuzzySearchInvoices, formatDZD } from './utils';

import InvoiceCard from './components/InvoiceCard';
import CreateInvoiceModal from './components/CreateInvoiceModal';
import EditInvoiceModal from './components/EditInvoiceModal';
import LivraisonModal from './components/LivraisonModal';
import VendreModal from './components/VendreModal';
import CreateEmployeeModal from './components/CreateEmployeeModal';

import {
  syncInvoices,
  saveInvoiceToFirestore,
  saveInvoicesToFirestoreBatch,
  syncEmployees,
  saveEmployeeToFirestore,
  deleteEmployeeFromFirestore,
  saveEmployeesToFirestoreBatch,
  syncNotes,
  saveNotesToFirestoreBatch,
  syncLivreurs,
  saveLivreurToFirestore,
  deleteLivreurFromFirestore,
  clearAllFirestoreData,
  NoteItem
} from './lib/firebase';
import {
  exportAppBackupJSON,
  exportInvoicesCSV,
  parseBackupFile,
  AppBackupData
} from './lib/backup';


// ----------------------------------------------------
// Core Settings Pane Component
// ----------------------------------------------------
interface SettingsPaneProps {
  employees: Employee[];
  invoices: Invoice[];
  livreurs: string[];
  setIsCreateEmployeeOpen: (open: boolean) => void;
  activeSettingsTab: 'Employé' | 'Statistique';
  setActiveSettingsTab: (tab: 'Employé' | 'Statistique') => void;
  setShowSettings: (show: boolean) => void;
  formatDZD: (val: number) => string;
  onClearAllData: () => Promise<void> | void;
  saveEmployees: (newEmployees: Employee[]) => void;
  onUpdateEmployee: (updatedEmployee: Employee) => Promise<void> | void;
  onDeleteEmployee: (employeeId: string) => Promise<void> | void;
  onImportData: (data: AppBackupData, mode: 'merge' | 'replace') => Promise<void>;
  canResetApp?: boolean;
  currentEmployeePassword?: string;
}

function SettingsPane({
  employees,
  invoices,
  livreurs,
  setIsCreateEmployeeOpen,
  activeSettingsTab,
  setActiveSettingsTab,
  setShowSettings,
  formatDZD,
  onClearAllData,
  onUpdateEmployee,
  onDeleteEmployee,
  onImportData,
  canResetApp = true,
  currentEmployeePassword
}: SettingsPaneProps) {
  const [password, setPassword] = useState('');
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [pwdError, setPwdError] = useState('');

  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('Vendeur');
  const [editStatus, setEditStatus] = useState<'Actif' | 'Inactif'>('Actif');
  const [editPassword, setEditPassword] = useState('');
  const [editPermissions, setEditPermissions] = useState<EmployeePermissions>(DEFAULT_EMPLOYEE_PERMISSIONS);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDeleteEmployee, setConfirmDeleteEmployee] = useState(false);
  const [modalError, setModalError] = useState('');

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [newNote, setNewNote] = useState('');

  // Local Stats filters
  const [statEmployeeFilter, setStatEmployeeFilter] = useState<string>('tous');
  const [statDurationFilter, setStatDurationFilter] = useState<string>('tous'); // 'tous', 'today', '7days', '30days', 'this_month', 'custom'
  const [statStartDate, setStatStartDate] = useState<string>('');
  const [statEndDate, setStatEndDate] = useState<string>('');
  const [isStatFiltersExpanded, setIsStatFiltersExpanded] = useState<boolean>(true);

  // Backup Export / Import state
  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<{ fileName: string; data: AppBackupData } | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const unsubscribe = syncNotes(setNotes);
    return () => unsubscribe();
  }, []);

  const handleExportJSON = () => {
    try {
      const filename = exportAppBackupJSON({ invoices, employees, notes, livreurs });
      setBackupFeedback({
        type: 'success',
        message: `Sauvegarde JSON exportée (${filename}) : ${invoices.length} facture(s), ${employees.length} employé(s), ${notes.length} note(s).`
      });
    } catch (err: any) {
      setBackupFeedback({
        type: 'error',
        message: err?.message || 'Erreur lors de l\'exportation JSON.'
      });
    }
  };

  const handleExportCSV = () => {
    try {
      const filename = exportInvoicesCSV(invoices);
      setBackupFeedback({
        type: 'success',
        message: `Export CSV réussi (${filename}) : ${invoices.length} facture(s) exportée(s).`
      });
    } catch (err: any) {
      setBackupFeedback({
        type: 'error',
        message: err?.message || 'Erreur lors de l\'exportation CSV.'
      });
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupFeedback(null);
    try {
      const parsed = await parseBackupFile(file);
      setPendingImport({ fileName: file.name, data: parsed });
      setImportMode('merge');
    } catch (err: any) {
      setPendingImport(null);
      setBackupFeedback({
        type: 'error',
        message: err?.message || 'Impossible de lire ce fichier.'
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setIsImporting(true);
    setBackupFeedback(null);

    try {
      const imported = pendingImport.data;
      await onImportData(imported, importMode);

      // Update Notes collection as well
      const shouldUpdateNotes = imported.notes.length > 0 || (importMode === 'replace' && imported.sourceType === 'json');
      if (shouldUpdateNotes) {
        let nextNotes: NoteItem[];
        if (importMode === 'replace' && imported.sourceType === 'json') {
          nextNotes = imported.notes;
        } else {
          const map = new Map<string, NoteItem>(notes.map((n) => [n.id, n]));
          for (const note of imported.notes) {
            map.set(note.id, note);
          }
          nextNotes = Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        setNotes(nextNotes);
        await saveNotesToFirestoreBatch(nextNotes, notes);
      }

      setBackupFeedback({
        type: 'success',
        message: `Importation réussie (${importMode === 'merge' ? 'Fusion' : 'Remplacement'}) : ${imported.invoices.length} facture(s), ${imported.employees.length} employé(s), ${imported.notes.length} note(s), ${imported.livreurs.length} livreur(s).`
      });
      setPendingImport(null);
    } catch (err: any) {
      setBackupFeedback({
        type: 'error',
        message: err?.message || 'Erreur lors de l\'importation des données.'
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    const item: NoteItem = {
      id: Date.now().toString(),
      content: newNote.trim(),
      createdAt: new Date().toISOString()
    };
    const updatedNotes = [item, ...notes];
    setNotes(updatedNotes);
    await saveNotesToFirestoreBatch(updatedNotes, notes);
    setNewNote('');
  };

  const handleDeleteNote = async (id: string) => {
    const updatedNotes = notes.filter(n => n.id !== id);
    setNotes(updatedNotes);
    await saveNotesToFirestoreBatch(updatedNotes, notes);
  };

  const handleSaveEmployeeInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    if (!editName.trim()) {
      setModalError('Le nom complet ne peut pas être vide.');
      return;
    }
    if (!editPhone.trim()) {
      setModalError('Le numéro de téléphone ne peut pas être vide.');
      return;
    }
    if (!editPassword.trim()) {
      setModalError('Le mot de passe ne peut pas être vide.');
      return;
    }

    const updatedEmployee: Employee = {
      ...selectedEmployee,
      name: editName.trim(),
      phone: editPhone.trim(),
      role: editRole,
      status: editStatus,
      password: editPassword.trim(),
      permissions: editPermissions
    };

    await onUpdateEmployee(updatedEmployee);
    setSelectedEmployee(null);
    setConfirmDeleteEmployee(false);
  };

  const handleDeleteSelectedEmployee = async () => {
    if (!selectedEmployee) return;
    await onDeleteEmployee(selectedEmployee.id);
    setSelectedEmployee(null);
    setConfirmDeleteEmployee(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      
      {/* Header of Settings Panel */}
      <div className="bg-[#171b34] text-white rounded-2xl p-5 border border-[#f8ef1d]/30 shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-lg font-black tracking-tight text-[#f8ef1d] flex items-center gap-2">
            <Settings className="w-5 h-5 animate-spin text-[#f8ef1d]" style={{ animationDuration: '6s' }} />
            <span>Paramètres • {activeSettingsTab}</span>
          </h2>
          <p className="text-xs text-zinc-300 mt-1">
            Gérez vos employés et consultez les statistiques de performance de Prince Ecom.
          </p>
          {canResetApp && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 mt-3">
              {!showPasswordInput ? (
                <button
                  type="button"
                  id="btn-clear-all-data-trigger"
                  onClick={() => {
                    setShowPasswordInput(true);
                    setPwdError('');
                    setPassword('');
                  }}
                  className="px-2.5 py-1 bg-red-650 hover:bg-red-700 active:bg-red-800 text-[10px] font-black uppercase text-white rounded-lg transition tracking-wider flex items-center space-x-1 cursor-pointer shadow-sm border border-red-500/20"
                >
                  <Trash2 className="w-3 h-3 text-red-100" />
                  <span>Effacer les données</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 bg-black/45 p-1.5 rounded-lg border border-red-500/35">
                  <input
                    type="password"
                    placeholder="Mot de passe"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setPwdError('');
                    }}
                    className="bg-[#171b34] text-white text-[10px] px-2 py-1 rounded border border-white/10 outline-none w-44 font-mono focus:border-[#f8ef1d]/50"
                  />
                  <button
                    type="button"
                    id="btn-clear-all-data-confirm"
                    onClick={async () => {
                      const isMasterPass = password === 'PrinceEcom';
                      const isUserPass = Boolean(currentEmployeePassword) && password === currentEmployeePassword;
                      if (isMasterPass || isUserPass) {
                        await onClearAllData();
                        setNotes([]); // clears state notes
                        setShowPasswordInput(false);
                        setPassword('');
                        alert('Toutes les données de l\'application ont été effacées avec succès !');
                      } else {
                        setPwdError('Mot de passe incorrect !');
                      }
                    }}
                    className="px-2 py-1 bg-[#f8ef1d] hover:bg-[#d8cf12] text-[#171b34] text-[9.5px] font-black rounded cursor-pointer transition uppercase"
                  >
                    Valider
                  </button>
                  <button
                    type="button"
                    id="btn-clear-all-data-cancel"
                    onClick={() => {
                      setShowPasswordInput(false);
                      setPassword('');
                      setPwdError('');
                    }}
                    className="px-2 py-1 bg-white/15 hover:bg-white/25 text-white text-[9.5px] font-bold rounded cursor-pointer transition uppercase"
                  >
                    Annuler
                  </button>
                  {pwdError && (
                    <span className="text-[10px] text-red-400 font-bold ml-1">{pwdError}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sub-tabs switch: (employé, statistique) */}
        <div className="bg-white/10 p-1 rounded-xl flex items-center border border-white/10">
          <button
            type="button"
            id="tab-settings-employee"
            onClick={() => setActiveSettingsTab('Employé')}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
              activeSettingsTab === 'Employé'
                ? 'bg-[#f8ef1d] text-[#171b34] shadow-xs'
                : 'text-zinc-350 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Employé</span>
          </button>
          <button
            type="button"
            id="tab-settings-statistics"
            onClick={() => setActiveSettingsTab('Statistique')}
            className={`px-4 py-1.5 rounded-lg text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
              activeSettingsTab === 'Statistique'
                ? 'bg-[#f8ef1d] text-[#171b34] shadow-xs'
                : 'text-zinc-350 hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Statistique</span>
          </button>
        </div>
      </div>

      {/* TAB CONTENT: Employé */}
      {activeSettingsTab === 'Employé' && (
        <div className="space-y-4 animate-fadeIn">
          <div className="flex justify-between items-center sm:flex-row flex-col gap-3">
            <div className="space-y-0.5 justify-start self-start">
              <h3 className="text-sm font-black tracking-tight text-zinc-900 dark:text-zinc-100">
                Gestion d'Équipe ({employees.length} employés)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Membres enregistrés ayant accès à l'application Prince Ecom
              </p>
            </div>

            {/* Bouton Ajouter un nouvel employé */}
            <button
              type="button"
              id="add-employee-btn"
              onClick={() => setIsCreateEmployeeOpen(true)}
              className="w-full sm:w-auto flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs text-xs font-black transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Ajouter un nouveau employé</span>
            </button>
          </div>

          {/* Employees list cards list */}
          {employees.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 rounded-xl p-8 text-center border border-zinc-200 dark:border-zinc-850">
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Aucun employé pour le moment.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {employees.map((emp) => (
                <div 
                  key={emp.id}
                  onClick={() => {
                    setSelectedEmployee(emp);
                    setEditName(emp.name || '');
                    setEditPhone(emp.phone || '');
                    setEditRole(emp.role || 'Vendeur');
                    setEditStatus(emp.status || 'Actif');
                    setEditPassword(emp.password || '123');
                    setEditPermissions({
                      accessSettings: Boolean(emp.permissions?.accessSettings),
                      allowResetApp: Boolean(emp.permissions?.allowResetApp),
                      editInvoicesAndNotes: Boolean(emp.permissions?.editInvoicesAndNotes),
                      viewInvoiceNotes: Boolean(emp.permissions?.viewInvoiceNotes)
                    });
                    setShowPassword(false);
                    setConfirmDeleteEmployee(false);
                    setModalError('');
                  }}
                  className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs hover:shadow-xs cursor-pointer hover:border-amber-500/55 dark:hover:border-amber-400/50 hover:bg-amber-500/[0.01] dark:hover:bg-amber-400/[0.01] transition duration-150 flex flex-col justify-between"
                  title="Cliquez pour modifier les informations de l'employé"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-start">
                      <span className="text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 px-2 py-0.5 rounded-md font-bold uppercase tracking-wider">
                        {emp.role}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-black border ${
                        emp.status === 'Inactif'
                          ? 'bg-red-50 text-red-700 border-red-100 dark:bg-red-950/25 dark:text-red-400 dark:border-red-900/40'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/25 dark:text-emerald-400 dark:border-emerald-900/40'
                      }`}>
                        {emp.status === 'Inactif' ? '🔴' : '🟢'} {emp.status}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-xs font-black text-zinc-900 dark:text-zinc-100">{emp.name}</h4>
                      <p className="text-[11px] font-mono text-zinc-500">{emp.phone}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex justify-between items-center text-[10px] text-zinc-400">
                    <span>Date d’entrée :</span>
                    <span>{new Date(emp.createdAt).toLocaleDateString('fr-FR')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Statistique */}
      {activeSettingsTab === 'Statistique' && (() => {
        // Compute dynamic statistics based on applied filters
        const filteredInvoicesForStats = invoices.filter(inv => {
          // 1. Employee filter
          if (statEmployeeFilter !== 'tous') {
            if (statEmployeeFilter === 'PrinceEcom') {
              if (inv.treatedBy !== 'Employeur' && inv.treatedByName !== 'PrinceEcom') {
                return false;
              }
            } else {
              if (inv.treatedByName !== statEmployeeFilter) {
                return false;
              }
            }
          }

          // 2. Date / Duration filter
          if (statDurationFilter !== 'tous') {
            const invDate = new Date(inv.createdAt);
            const now = new Date();
            const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            
            if (statDurationFilter === 'today') {
              if (invDate < todayStart) return false;
            } else if (statDurationFilter === '7days') {
              const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
              if (invDate < sevenDaysAgo) return false;
            } else if (statDurationFilter === '30days') {
              const thirtyDaysAgo = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000);
              if (invDate < thirtyDaysAgo) return false;
            } else if (statDurationFilter === 'this_month') {
              const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
              if (invDate < firstOfMonth) return false;
            } else if (statDurationFilter === 'custom') {
              if (statStartDate) {
                const start = new Date(statStartDate);
                start.setHours(0, 0, 0, 0);
                if (invDate < start) return false;
              }
              if (statEndDate) {
                const end = new Date(statEndDate);
                end.setHours(23, 59, 59, 999);
                if (invDate > end) return false;
              }
            }
          }
          return true;
        });

        return (
          <div className="space-y-5 animate-fadeIn">
            
            {/* Filters Bar for Statistics */}
            <div className={`bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-2xs transition-all ${isStatFiltersExpanded ? 'p-4 space-y-3' : 'px-3 py-2'}`}>
              <button
                type="button"
                onClick={() => setIsStatFiltersExpanded(prev => !prev)}
                className={`w-full flex items-center justify-between gap-2 cursor-pointer text-left ${isStatFiltersExpanded ? 'pb-2 border-b border-zinc-150 dark:border-zinc-800' : ''}`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#f8ef1d] shrink-0" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-200 truncate">
                    Filtres de recherche et de période
                  </h4>
                  {!isStatFiltersExpanded && (statEmployeeFilter !== 'tous' || statDurationFilter !== 'tous') && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      ({filteredInvoicesForStats.length})
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  <span>{isStatFiltersExpanded ? 'Réduire' : 'Agrandir'}</span>
                  {isStatFiltersExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {isStatFiltersExpanded && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Filter 1: Nom d'employé */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                        Filtrer par collaborateur
                      </label>
                      <select
                        value={statEmployeeFilter}
                        onChange={(e) => setStatEmployeeFilter(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none font-medium cursor-pointer"
                      >
                        <option value="tous">Tous les intervenants</option>
                        <option value="PrinceEcom">PrinceEcom (Employeur)</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.name}>{emp.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Filter 2: Date ou Durée */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                        Période temporelle
                      </label>
                      <select
                        value={statDurationFilter}
                        onChange={(e) => setStatDurationFilter(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none font-medium cursor-pointer"
                      >
                        <option value="tous">Toutes les dates</option>
                        <option value="today">Aujourd'hui</option>
                        <option value="7days">7 derniers jours</option>
                        <option value="30days">30 derniers jours</option>
                        <option value="this_month">Ce mois-ci</option>
                        <option value="custom">Période personnalisée 📅</option>
                      </select>
                    </div>

                    {/* Filter 3: Custom Date Range (Conditional) */}
                    {statDurationFilter === 'custom' && (
                      <div className="space-y-1 grid grid-cols-2 gap-2 animate-fadeIn">
                        <div>
                          <label className="block text-[10px] font-black text-zinc-550 dark:text-zinc-400 uppercase tracking-widest mb-1">
                            Date début
                          </label>
                          <input
                            type="date"
                            value={statStartDate}
                            onChange={(e) => setStatStartDate(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-zinc-550 dark:text-zinc-400 uppercase tracking-widest mb-1">
                            Date fin
                          </label>
                          <input
                            type="date"
                            value={statEndDate}
                            onChange={(e) => setStatEndDate(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {(statEmployeeFilter !== 'tous' || statDurationFilter !== 'tous') && (
                    <div className="pt-2 flex justify-between items-center text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider">
                      <span>📌 Filtres actifs : {filteredInvoicesForStats.length} facture(s) correspondante(s)</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStatEmployeeFilter('tous');
                          setStatDurationFilter('tous');
                          setStatStartDate('');
                          setStatEndDate('');
                        }}
                        className="text-[10px] font-bold text-rose-500 hover:text-rose-600 underline cursor-pointer uppercase tracking-wider transition"
                      >
                        Réinitialiser les filtres
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Visual statistics dashboard grid */}
            {(() => {
              // 1. Chiffre d'Affaires Encaissé (Factures Payées uniquement)
              const totalVentes = filteredInvoicesForStats.reduce((acc, curr) => {
                if (curr.status !== 'Payé') return acc;
                const itemsTotal = (curr.items || []).reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                return acc + (curr.totalEncaisse ?? total);
              }, 0);

              // 2. Coût d'Achat total (factures Payées)
              const totalAchats = filteredInvoicesForStats.reduce((acc, curr) => {
                if (curr.status !== 'Payé') return acc;
                return acc + (Number(curr.prixAchat) || 0);
              }, 0);

              // 3. Bénéfice Net (Ventes - Achats)
              const totalBenefice = totalVentes - totalAchats;

              // 4. Volume global de toutes les commandes (tous les statuts confondus)
              const totalVolumeGlobal = filteredInvoicesForStats.reduce((acc, curr) => {
                const itemsTotal = (curr.items || []).reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                return acc + (curr.status === 'Payé' && curr.totalEncaisse !== undefined ? curr.totalEncaisse : total);
              }, 0);

              // 5. Total de tous les articles / pièces commandées
              const totalArticlesCount = filteredInvoicesForStats.reduce((sum, inv) => {
                return sum + (inv.items || []).reduce((s, it) => s + (Number(it.qty) || 1), 0);
              }, 0);

              const isEmployerMatch = (inv: Invoice) => {
                return inv.treatedBy === 'Employeur' || inv.treatedByName === 'PrinceEcom';
              };

              const empFactures = filteredInvoicesForStats.filter(i => !isEmployerMatch(i));
              const empArticles = empFactures.reduce((s, inv) => s + (inv.items || []).reduce((q, it) => q + (Number(it.qty) || 1), 0), 0);
              const empVolume = empFactures.reduce((acc, curr) => {
                const itemsTotal = (curr.items || []).reduce((s, item) => s + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                return acc + (curr.status === 'Payé' && curr.totalEncaisse !== undefined ? curr.totalEncaisse : total);
              }, 0);
              const empBenefice = empFactures.reduce((acc, curr) => {
                if (curr.status !== 'Payé') return acc;
                const itemsTotal = (curr.items || []).reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                const vente = curr.totalEncaisse ?? total;
                const achat = Number(curr.prixAchat) || 0;
                return acc + (vente - achat);
              }, 0);

              const patronFactures = filteredInvoicesForStats.filter(i => isEmployerMatch(i));
              const patronArticles = patronFactures.reduce((s, inv) => s + (inv.items || []).reduce((q, it) => q + (Number(it.qty) || 1), 0), 0);
              const patronVolume = patronFactures.reduce((acc, curr) => {
                const itemsTotal = (curr.items || []).reduce((s, item) => s + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                return acc + (curr.status === 'Payé' && curr.totalEncaisse !== undefined ? curr.totalEncaisse : total);
              }, 0);
              const patronBenefice = patronFactures.reduce((acc, curr) => {
                if (curr.status !== 'Payé') return acc;
                const itemsTotal = (curr.items || []).reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);
                const total = Math.max(0, itemsTotal - (curr.discount || 0));
                const vente = curr.totalEncaisse ?? total;
                const achat = Number(curr.prixAchat) || 0;
                return acc + (vente - achat);
              }, 0);

              const payeesCount = filteredInvoicesForStats.filter(inv => inv.status === 'Payé').length;

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                    {/* 1. BENEFICE / GAIN TOTAL CARD */}
                    <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent dark:from-emerald-950/40 dark:via-zinc-900 dark:to-zinc-900 rounded-xl border-2 border-emerald-500/40 p-4 shadow-sm space-y-1 relative overflow-hidden">
                      <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400">
                        <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Bénéfices / Gain Net</span>
                        </span>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                          Net
                        </span>
                      </div>
                      <p className={`text-xl font-black font-mono ${totalBenefice >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                        {formatDZD(totalBenefice)}
                      </p>
                      <p className="text-[9.5px] text-zinc-500 dark:text-zinc-400">
                        Gain net (Ventes - Achats)
                      </p>
                    </div>

                    {/* 2. Revenue Card (Payé réel) */}
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Chiffre d’Affaires</span>
                        <DollarSign className="w-4 h-4 text-emerald-555" />
                      </div>
                      <p className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-450">
                        {formatDZD(totalVentes)}
                      </p>
                      <p className="text-[10px] text-zinc-400">Total payé réel (DA)</p>
                    </div>

                    {/* 3. Global Orders Volume (All statuses) */}
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Volume Global</span>
                        <Briefcase className="w-4 h-4 text-amber-500" />
                      </div>
                      <p className="text-lg font-black font-mono text-amber-600 dark:text-amber-400">
                        {formatDZD(totalVolumeGlobal)}
                      </p>
                      <p className="text-[10px] text-zinc-400">Toutes commandes (DA)</p>
                    </div>

                    {/* 4. Total Articles (Quantités cumulées) */}
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Total Articles</span>
                        <Package className="w-4 h-4 text-purple-500" />
                      </div>
                      <p className="text-lg font-black font-mono text-purple-600 dark:text-purple-400">
                        {totalArticlesCount} pièce{totalArticlesCount > 1 ? 's' : ''}
                      </p>
                      <p className="text-[10px] text-zinc-400">Quantité totale d'articles</p>
                    </div>

                    {/* 5. Cost of Purchase Card */}
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Coût d'Achat</span>
                        <Tag className="w-4 h-4 text-blue-500" />
                      </div>
                      <p className="text-lg font-black font-mono text-zinc-800 dark:text-zinc-200">
                        {formatDZD(totalAchats)}
                      </p>
                      <p className="text-[10px] text-zinc-400">Achats factures payées</p>
                    </div>

                    {/* 6. Volume orders & Rate */}
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center text-zinc-400">
                        <span className="text-[10px] font-bold uppercase tracking-wider">Total Commandes</span>
                        <Users className="w-4 h-4 text-[#171b34] dark:text-[#f8ef1d]" />
                      </div>
                      <p className="text-lg font-black text-zinc-800 dark:text-zinc-200 font-mono">
                        {filteredInvoicesForStats.length} PE
                      </p>
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {payeesCount} réglée{payeesCount > 1 ? 's' : ''} ({filteredInvoicesForStats.length > 0 ? Math.round((payeesCount / filteredInvoicesForStats.length) * 100) : 0}%)
                      </p>
                    </div>
                  </div>

                  {/* Additional detailed metrics */}
                  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-wider text-zinc-500 pb-2 border-b border-zinc-100 dark:border-zinc-850">
                      Contribution et répartition par membre traitant
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Treated by Employé */}
                      <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/30 rounded-lg border border-zinc-100 dark:border-zinc-800 space-y-2">
                        <p className="text-[10px] font-black text-zinc-550 dark:text-zinc-400 uppercase tracking-widest">
                          🤵 Actions de l'Employé
                        </p>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500">Factures prises en charge:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">{empFactures.length}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500">Articles traités:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">{empArticles} pièce{empArticles > 1 ? 's' : ''}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500">Volume généré:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                            {formatDZD(empVolume)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500 font-semibold">Bénéfice net généré:</span>
                          <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            +{formatDZD(empBenefice)}
                          </span>
                        </div>
                      </div>

                      {/* Treated by Employeur */}
                      <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/30 rounded-lg border border-zinc-100 dark:border-zinc-800 space-y-2">
                        <p className="text-[10px] font-black text-[#171b34] dark:text-[#f8ef1d] uppercase tracking-widest">
                          👑 Actions de l'Employeur
                        </p>
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-zinc-500">Factures prises en charge:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">{patronFactures.length}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500">Articles traités:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">{patronArticles} pièce{patronArticles > 1 ? 's' : ''}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500">Volume généré:</span>
                          <span className="text-xs font-bold font-mono text-zinc-800 dark:text-zinc-200">
                            {formatDZD(patronVolume)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-100 dark:border-zinc-800">
                          <span className="text-xs text-zinc-500 font-semibold">Bénéfice net généré:</span>
                          <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400 font-black">
                            +{formatDZD(patronBenefice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Sauvegarde & Restauration (Export / Import JSON & CSV) */}
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-zinc-100 dark:border-zinc-850">
                <div className="flex items-center space-x-2">
                  <Download className="w-4 h-4 text-[#f8ef1d]" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                    Sauvegarde & Restauration (Export / Import)
                  </h4>
                </div>
                <span className="text-[10px] font-semibold text-zinc-400">
                  {invoices.length} facture(s) • {employees.length} employé(s) • {notes.length} note(s)
                </span>
              </div>

              {backupFeedback && (
                <div
                  className={`p-3 rounded-lg text-xs font-bold border ${
                    backupFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50'
                      : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50'
                  }`}
                >
                  {backupFeedback.type === 'success' ? '✅ ' : '⚠️ '}
                  {backupFeedback.message}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Export Block */}
                <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/30 rounded-xl border border-zinc-100 dark:border-zinc-800 space-y-3">
                  <div>
                    <p className="text-[11px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                      Exporter les données
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Téléchargez une sauvegarde externe complète (JSON) ou le tableau des factures (CSV).
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      id="btn-export-json"
                      onClick={handleExportJSON}
                      className="flex-1 flex items-center justify-center space-x-1.5 px-3 py-2 bg-[#171b34] hover:bg-[#171b34]/90 text-[#f8ef1d] rounded-lg text-xs font-black transition cursor-pointer shadow-xs"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>Exporter JSON</span>
                    </button>
                    <button
                      type="button"
                      id="btn-export-csv"
                      onClick={handleExportCSV}
                      className="flex-1 flex items-center justify-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition cursor-pointer shadow-xs"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Exporter CSV</span>
                    </button>
                  </div>
                </div>

                {/* Import Block */}
                <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950/30 rounded-xl border border-zinc-100 dark:border-zinc-800 space-y-3">
                  <div>
                    <p className="text-[11px] font-black text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                      Importer une sauvegarde
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Restaurez des factures et données déjà exportées (.json ou .csv).
                    </p>
                  </div>

                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,.csv,application/json,text/csv"
                    onChange={handleImportFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    id="btn-import-backup"
                    onClick={() => importInputRef.current?.click()}
                    disabled={isImporting}
                    className="w-full flex items-center justify-center space-x-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white rounded-lg text-xs font-black transition cursor-pointer shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choisir un fichier (.JSON / .CSV)</span>
                  </button>
                </div>
              </div>

              {/* Confirmation preview box before importing */}
              {pendingImport && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                        Fichier prêt : <span className="font-mono text-amber-700 dark:text-amber-400">{pendingImport.fileName}</span>
                      </p>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                        Contenu détecté : <strong>{pendingImport.data.invoices.length}</strong> facture(s),{' '}
                        <strong>{pendingImport.data.employees.length}</strong> employé(s),{' '}
                        <strong>{pendingImport.data.notes.length}</strong> note(s),{' '}
                        <strong>{pendingImport.data.livreurs.length}</strong> livreur(s).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('merge')}
                      className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                        importMode === 'merge'
                          ? 'bg-white dark:bg-zinc-900 border-amber-500 ring-1 ring-amber-500'
                          : 'bg-white/60 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                        Fusionner (Recommandé)
                      </p>
                      <p className="text-[10px] text-zinc-500 mt-0.5">
                        Ajoute et met à jour sans supprimer les données existantes.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setImportMode('replace')}
                      className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                        importMode === 'replace'
                          ? 'bg-white dark:bg-zinc-900 border-rose-500 ring-1 ring-rose-500'
                          : 'bg-white/60 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <p className="text-xs font-black text-rose-600 dark:text-rose-400">
                        Remplacer tout
                      </p>
                      <p className="text-[10px] text-zinc-500 mt-0.5">
                        {pendingImport.data.sourceType === 'csv'
                          ? 'Remplace uniquement les factures actuelles par celles du CSV.'
                          : 'Remplace les données actuelles par celles de cette sauvegarde.'}
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPendingImport(null)}
                      disabled={isImporting}
                      className="px-4 py-2 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 rounded-lg text-xs font-bold cursor-pointer hover:bg-zinc-50 transition"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      id="btn-confirm-import"
                      onClick={handleConfirmImport}
                      disabled={isImporting}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-black cursor-pointer transition"
                    >
                      {isImporting ? 'Importation en cours...' : 'Confirmer l\'importation'}
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        );
      })()}

      {/* ----------------- SECTON NOTES (EN BAS DU PANNEAU) ----------------- */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex items-center space-x-2 pb-2 border-b border-[#f8ef1d]/30">
          <StickyNote className="w-4 h-4 text-[#cbd5e1] dark:text-[#a1a1aa]" />
          <h4 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
            Notes & Mémos de l'établissement (classés par date)
          </h4>
        </div>

        {/* Form to Add Note */}
        <form onSubmit={handleAddNote} className="flex gap-2">
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Écrire une petite note ici (ex: Horaires de travail, consignes de livraison...)"
            className="flex-1 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-[#f8ef1d]"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition cursor-pointer flex items-center space-x-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Enregistrer</span>
          </button>
        </form>

        {/* Notes list sorted by date */}
        {notes.length === 0 ? (
          <p className="text-[11px] text-zinc-400 italic">Aucune note enregistrée pour le moment.</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto overscroll-y-contain touch-pan-y pr-1">
            {[...notes]
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .map((note) => {
                const dateObj = new Date(note.createdAt);
                const formattedDate = dateObj.toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });
                return (
                  <div
                    key={note.id}
                    className="p-2.5 bg-zinc-50 dark:bg-zinc-950/40 rounded-lg border border-zinc-100 dark:border-zinc-800"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-zinc-800 dark:text-zinc-200 font-medium whitespace-pre-wrap">
                        {note.content}
                      </p>
                      <span className="block text-[9px] font-mono text-zinc-400">
                        {formattedDate}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Back button */}
      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={() => setShowSettings(false)}
          className="px-6 py-2 bg-[#171b34] text-white text-xs font-black tracking-wider uppercase rounded-xl shadow-xs cursor-pointer hover:bg-[#171b34]/90 transition"
        >
          ◀ Retourner au Tableau de Bord
        </button>
      </div>

      {/* Pop-up de modification des informations de l'employé */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => {
              setSelectedEmployee(null);
              setConfirmDeleteEmployee(false);
            }}
          />
          
          {/* Container */}
          <div className="relative z-10 w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 flex flex-col animate-fadeIn text-zinc-950 dark:text-zinc-50">
            {/* Header */}
            <div className="p-4 border-b border-zinc-150 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-900 sticky top-0 z-10">
              <div className="flex items-center space-x-2.5">
                <div className="p-1.5 bg-[#171b34] text-[#f8ef1d] rounded-lg">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                    Modifier les informations de l'employé
                  </h3>
                  <p className="text-[10px] text-zinc-500">
                    Employé : {selectedEmployee.name}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setSelectedEmployee(null);
                  setConfirmDeleteEmployee(false);
                }} 
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEmployeeInfo} className="p-5 space-y-4">
              {modalError && (
                <div className="p-2 bg-red-50 text-red-600 rounded-lg text-xs font-bold border border-red-100">
                  ⚠️ {modalError}
                </div>
              )}

              {/* Nom Complet */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Nom Complet <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-400" />
                  <input
                    type="text"
                    required
                    placeholder="Ex: Hichem Gherbi"
                    value={editName}
                    onChange={(e) => {
                      setEditName(e.target.value);
                      setModalError('');
                    }}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#171b34]/15 focus:border-[#171b34]"
                  />
                </div>
              </div>

              {/* Numéro de Téléphone */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Numéro de Téléphone <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-400" />
                  <input
                    type="tel"
                    required
                    placeholder="Ex: 0555 12 34 56"
                    value={editPhone}
                    onChange={(e) => {
                      setEditPhone(e.target.value);
                      setModalError('');
                    }}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#171b34]/15 focus:border-[#171b34]"
                  />
                </div>
              </div>

              {/* Mot de Passe */}
              <div>
                <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Mot de Passe de Connexion <span className="text-red-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <Lock className="absolute left-2.5 top-2.5 w-4 h-4 text-zinc-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Entrez le mot de passe"
                    value={editPassword}
                    onChange={(e) => {
                      setEditPassword(e.target.value);
                      setModalError('');
                    }}
                    className="w-full pl-9 pr-10 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#171b34]/15 focus:border-[#171b34] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-350 transition cursor-pointer"
                    title={showPassword ? "Masquer" : "Afficher"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Poste Occupé & Statut */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                    Poste Occupé
                  </label>
                  <div className="relative">
                    <Briefcase className="absolute left-2 top-2.5 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value)}
                      className="w-full pl-7 pr-1 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#171b34]/15 focus:border-[#171b34] cursor-pointer"
                    >
                      <option value="Vendeur">Vendeur</option>
                      <option value="Livreur">Livreur</option>
                      <option value="Préparateur">Préparateur</option>
                      <option value="Directeur">Directeur</option>
                      <option value="Manager & Gestion">Manager & Gestion</option>
                      {!['Vendeur', 'Livreur', 'Préparateur', 'Directeur', 'Manager & Gestion'].includes(editRole) && (
                        <option value={editRole}>{editRole}</option>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-1">
                    Statut
                  </label>
                  <div className="relative">
                    <ToggleLeft className="absolute left-2 top-2.5 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as 'Actif' | 'Inactif')}
                      className="w-full pl-7 pr-1 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#171b34]/15 focus:border-[#171b34] cursor-pointer"
                    >
                      <option value="Actif">🟢 Actif</option>
                      <option value="Inactif">🔴 Inactif</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Page autorisée checklist */}
              {(() => {
                const allEditSelected = EMPLOYEE_PERMISSION_ITEMS.every((item) => Boolean(editPermissions[item.key]));
                const toggleAllEditPermissions = () => {
                  const nextValue = !allEditSelected;
                  setEditPermissions({
                    accessSettings: nextValue,
                    allowResetApp: nextValue,
                    editInvoicesAndNotes: nextValue,
                    viewInvoiceNotes: nextValue
                  });
                };
                const toggleOneEditPermission = (key: keyof EmployeePermissions) => {
                  setEditPermissions((prev) => ({
                    ...prev,
                    [key]: !prev[key]
                  }));
                };

                return (
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/40 p-3 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800 pb-2">
                      <div className="flex items-center space-x-1.5">
                        <CheckSquare className="w-3.5 h-3.5 text-[#171b34] dark:text-[#f8ef1d]" />
                        <span className="text-[11px] font-black text-zinc-700 dark:text-zinc-200 uppercase tracking-wider">
                          Page autorisée
                        </span>
                      </div>
                      <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={allEditSelected}
                          onChange={toggleAllEditPermissions}
                          className="w-4 h-4 rounded-sm border-zinc-300 text-[#171b34] accent-[#171b34] cursor-pointer"
                        />
                        <span className="text-[10px] font-bold text-[#171b34] dark:text-[#f8ef1d] uppercase tracking-wider">
                          Tout sélectionner
                        </span>
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      {EMPLOYEE_PERMISSION_ITEMS.map((item) => {
                        const checked = Boolean(editPermissions[item.key]);
                        return (
                          <label
                            key={item.key}
                            className={`flex items-start space-x-2.5 p-2 rounded-lg border transition cursor-pointer select-none ${
                              checked
                                ? 'bg-white dark:bg-zinc-900 border-[#171b34]/30 dark:border-[#f8ef1d]/40 shadow-2xs'
                                : 'bg-white/60 dark:bg-zinc-900/40 border-zinc-200/70 dark:border-zinc-800 hover:bg-white dark:hover:bg-zinc-900'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOneEditPermission(item.key)}
                              className="mt-0.5 w-4 h-4 rounded-sm border-zinc-300 text-[#171b34] accent-[#171b34] shrink-0 cursor-pointer"
                            />
                            <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 leading-snug">
                              {item.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {allEditSelected && (
                      <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 rounded-lg px-2.5 py-1.5">
                        👑 Toutes les autorisations sont activées : accès complet identique à l’admin PrinceEcom.
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Delete Confirmation or Action Buttons */}
              {confirmDeleteEmployee ? (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2.5 animate-fadeIn">
                  <p className="text-[11px] font-bold text-red-700 leading-snug">
                    Voulez-vous vraiment supprimer l'employé <span className="underline">{selectedEmployee.name}</span> ? Toutes les informations des factures resteront enregistrées.
                  </p>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEmployee(false)}
                      className="w-1/2 py-2 bg-white border border-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-50 text-xs font-bold transition cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSelectedEmployee}
                      className="w-1/2 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center space-x-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirmer</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEmployee(null);
                        setConfirmDeleteEmployee(false);
                      }}
                      className="w-1/2 py-2 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-750 text-xs font-bold transition cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="w-1/2 py-2 bg-[#f8ef1d] hover:bg-[#d8cf12] text-[#171b34] rounded-lg text-xs font-black transition cursor-pointer"
                    >
                      Enregistrer
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteEmployee(true)}
                    className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center space-x-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer l'employé</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

    </div>
  );
}


// ----------------------------------------------------
// Secure Login Screen
// ----------------------------------------------------
interface LoginScreenProps {
  onLogin: (username: string, pass: string) => boolean;
}

function LoginScreen({ onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorError, setErrorError] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorError('Veuillez remplir tous les champs.');
      return;
    }
    const success = onLogin(username, password);
    if (!success) {
      setErrorError('Identifiants incorrects ou compte inactif !');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-zinc-950 flex flex-col items-center justify-center p-4 relative overflow-x-clip overflow-y-auto font-sans">
      {/* Subtle background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/3 w-80 h-80 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      <div className="w-full max-w-sm relative z-10">
        
        {/* Brand Logo Container */}
        <div className="text-center mb-8 animate-fadeIn">
          <div className="inline-flex items-center bg-[#171b34] px-6 py-4 rounded-2xl border-2 border-[#f8ef1d] shadow-xl shadow-[#171b34]/55 select-none">
            <div className="flex flex-col select-none leading-none text-left font-sans">
              <span className="text-[18px] font-sans font-black tracking-[0.25em] text-white uppercase leading-none">
                PRINCE
              </span>
              <span className="text-[13px] font-black tracking-[0.16em] text-[#f8ef1d] uppercase mt-1 leading-none">
                ECOM
              </span>
            </div>
          </div>
          <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-widest mt-4">
            Connexion au Logiciel
          </h2>
        </div>

        {/* Content Card */}
        <div className="bg-zinc-900/95 rounded-2xl border border-zinc-800 p-6 shadow-2xl space-y-5 animate-scaleIn">
          <form onSubmit={handleFormSubmit} className="space-y-4">
            
            {errorError && (
              <div className="p-2.5 bg-red-950/45 text-red-400 rounded-lg text-xs font-bold border border-red-900/50 flex items-center space-x-1">
                <span>⚠️ {errorError}</span>
              </div>
            )}

            {/* Username field */}
            <div className="space-y-1">
              <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                Nom d'utilisateur
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  placeholder="Ex: PrinceEcom"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorError('');
                  }}
                  className="w-full pl-10 pr-3 py-2 bg-zinc-950 rounded-xl border border-zinc-800 text-zinc-100 text-xs placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-amber-500/50 focus:border-amber-500"
                />
              </div>
            </div>

            {/* Password field */}
            <div className="space-y-1">
              <label className="block text-[10px] font-black text-zinc-400 uppercase tracking-widest">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                <input
                  type="password"
                  required
                  placeholder="Entrer votre mot de passe"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorError('');
                  }}
                  className="w-full pl-10 pr-3 py-2 bg-zinc-950 rounded-xl border border-zinc-800 text-zinc-100 text-xs placeholder-zinc-650 focus:outline-none focus:ring-1 focus:ring-amber-500/50 focus:border-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#f8ef1d] hover:bg-[#d8cf12] text-[#171b34] font-black tracking-wider uppercase text-xs rounded-xl shadow-md transition cursor-pointer"
            >
              Se connecter
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}


export default function App() {
  // ----------------------------------------------------
  // Core App State
  // ----------------------------------------------------
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [activeTab, setActiveTab] = useState<'En préparation' | 'En livraison' | 'Livré' | 'Historique'>('En préparation');
  
  // High-Security Auth states
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('prince_is_logged_in') === 'true';
  });
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    return (localStorage.getItem('prince_logged_role') as UserRole) || 'Employé';
  });
  const [currentUserName, setCurrentUserName] = useState<string>(() => {
    return localStorage.getItem('prince_logged_username') || '';
  });
  
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [isLivraisonOpen, setIsLivraisonOpen] = useState(false);
  const [livraisonTargetInvoice, setLivraisonTargetInvoice] = useState<Invoice | null>(null);
  const [isVendreOpen, setIsVendreOpen] = useState(false);
  const [vendreTargetInvoice, setVendreTargetInvoice] = useState<Invoice | null>(null);
  
  // Settings and Staff Management States
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [livreurs, setLivreurs] = useState<string[]>([]);

  const [isCreateEmployeeOpen, setIsCreateEmployeeOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'Employé' | 'Statistique'>('Employé');
 
  // Page-2 Floating Sub-menu UI
  const [showPage2SubMenu, setShowPage2SubMenu] = useState(false);
 
  // ----------------------------------------------------
  // Filters State (Filtres de recherche et de période - Employeur)
  // ----------------------------------------------------
  const [mainEmployeeFilter, setMainEmployeeFilter] = useState<string>('tous');
  const [mainDurationFilter, setMainDurationFilter] = useState<string>('tous'); // 'tous', 'today', '7days', '30days', 'this_month', 'custom'
  const [mainStartDate, setMainStartDate] = useState<string>('');
  const [mainEndDate, setMainEndDate] = useState<string>('');
  const [isMainFiltersExpanded, setIsMainFiltersExpanded] = useState<boolean>(true);

  // Load / Save invoices, employees and livreurs via Firebase sync (all start empty)
  useEffect(() => {
    const unsubscribe = syncInvoices((data) => {
      setInvoices(data);
      localStorage.setItem('prince_ecom_invoices', JSON.stringify(data));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = syncEmployees((data) => {
      setEmployees(data);
      localStorage.setItem('prince_ecom_employees', JSON.stringify(data));
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = syncLivreurs((data) => {
      setLivreurs(data);
      localStorage.setItem('prince_ecom_livreurs', JSON.stringify(data));
    });
    return () => unsubscribe();
  }, []);

  const saveInvoices = async (newInvoices: Invoice[]) => {
    setInvoices(newInvoices);
    localStorage.setItem('prince_ecom_invoices', JSON.stringify(newInvoices));
    await saveInvoicesToFirestoreBatch(newInvoices, invoices);
  };

  const saveEmployees = async (newEmployees: Employee[]) => {
    setEmployees(newEmployees);
    localStorage.setItem('prince_ecom_employees', JSON.stringify(newEmployees));
    await saveEmployeesToFirestoreBatch(newEmployees, employees);
  };

  const handleLogin = (username: string, pass: string): boolean => {
    // Check employer
    if (username.trim() === 'PrinceEcom' && pass.trim() === 'PrinceEcomm9877') {
      setIsLoggedIn(true);
      setCurrentRole('Employeur');
      setCurrentUserName('PrinceEcom');
      localStorage.setItem('prince_is_logged_in', 'true');
      localStorage.setItem('prince_logged_role', 'Employeur');
      localStorage.setItem('prince_logged_username', 'PrinceEcom');
      return true;
    }
    
    // Check active employees
    const matched = employees.find(
      (emp) => emp.name.toLowerCase() === username.trim().toLowerCase() && 
               emp.status === 'Actif' && 
               (emp.password === pass.trim() || (!emp.password && pass.trim() === '123'))
    );
    if (matched) {
      setIsLoggedIn(true);
      setCurrentRole('Employé');
      setCurrentUserName(matched.name);
      localStorage.setItem('prince_is_logged_in', 'true');
      localStorage.setItem('prince_logged_role', 'Employé');
      localStorage.setItem('prince_logged_username', matched.name);
      return true;
    }
    
    return false;
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentRole('Employé');
    setCurrentUserName('');
    localStorage.removeItem('prince_is_logged_in');
    localStorage.removeItem('prince_logged_role');
    localStorage.removeItem('prince_logged_username');
  };

  const handleCreateEmployeeSubmit = async (data: Omit<Employee, 'id' | 'createdAt'>) => {
    const newEmp: Employee = {
      ...data,
      id: `emp-${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const updated = [newEmp, ...employees];
    setEmployees(updated);
    localStorage.setItem('prince_ecom_employees', JSON.stringify(updated));
    await saveEmployeeToFirestore(newEmp);
  };

  const handleUpdateEmployee = async (updatedEmployee: Employee) => {
    const updated = employees.map(emp => emp.id === updatedEmployee.id ? updatedEmployee : emp);
    setEmployees(updated);
    localStorage.setItem('prince_ecom_employees', JSON.stringify(updated));
    await saveEmployeeToFirestore(updatedEmployee);
  };

  // Delete employee ONLY; all invoice data remains saved and untouched
  const handleDeleteEmployee = async (employeeId: string) => {
    const updated = employees.filter(emp => emp.id !== employeeId);
    setEmployees(updated);
    localStorage.setItem('prince_ecom_employees', JSON.stringify(updated));
    await deleteEmployeeFromFirestore(employeeId);
  };

  const handleClearAllData = async () => {
    setInvoices([]);
    setEmployees([]);
    setLivreurs([]);
    localStorage.removeItem('prince_ecom_invoices');
    localStorage.removeItem('prince_ecom_employees');
    localStorage.removeItem('prince_ecom_settings_notes');
    localStorage.removeItem('prince_ecom_livreurs');
    await clearAllFirestoreData();
  };

  const handleImportData = async (imported: AppBackupData, mode: 'merge' | 'replace') => {
    // 1. Invoices
    let nextInvoices: Invoice[];
    if (mode === 'replace') {
      nextInvoices = [...imported.invoices];
    } else {
      const invMap = new Map<string, Invoice>(invoices.map((inv) => [inv.id, inv]));
      for (const inv of imported.invoices) {
        invMap.set(inv.id, inv);
      }
      nextInvoices = Array.from(invMap.values());
    }
    nextInvoices.sort((a, b) => {
      const timeA = new Date(a.createdAt || '').getTime() || 0;
      const timeB = new Date(b.createdAt || '').getTime() || 0;
      return timeB - timeA;
    });
    const oldInvoices = invoices;
    setInvoices(nextInvoices);
    localStorage.setItem('prince_ecom_invoices', JSON.stringify(nextInvoices));
    await saveInvoicesToFirestoreBatch(nextInvoices, oldInvoices);

    // 2. Employees (for JSON backups or if employees are provided)
    const shouldUpdateEmployees =
      imported.employees.length > 0 || (mode === 'replace' && imported.sourceType === 'json');
    if (shouldUpdateEmployees) {
      let nextEmployees: Employee[];
      if (mode === 'replace' && imported.sourceType === 'json') {
        nextEmployees = [...imported.employees];
      } else {
        const empMap = new Map<string, Employee>(employees.map((e) => [e.id, e]));
        for (const emp of imported.employees) {
          empMap.set(emp.id, emp);
        }
        nextEmployees = Array.from(empMap.values());
      }
      const oldEmployees = employees;
      setEmployees(nextEmployees);
      localStorage.setItem('prince_ecom_employees', JSON.stringify(nextEmployees));
      await saveEmployeesToFirestoreBatch(nextEmployees, oldEmployees);
    }

    // 3. Livreurs (for JSON backups or if livreurs are provided)
    const shouldUpdateLivreurs =
      imported.livreurs.length > 0 || (mode === 'replace' && imported.sourceType === 'json');
    if (shouldUpdateLivreurs) {
      const oldLivreurs = livreurs;
      const nextLivreurs =
        mode === 'replace' && imported.sourceType === 'json'
          ? Array.from(new Set(imported.livreurs))
          : Array.from(new Set([...livreurs, ...imported.livreurs]));
      setLivreurs(nextLivreurs);
      localStorage.setItem('prince_ecom_livreurs', JSON.stringify(nextLivreurs));

      for (const liv of nextLivreurs) {
        if (!oldLivreurs.includes(liv)) {
          await saveLivreurToFirestore(liv);
        }
      }
      if (mode === 'replace' && imported.sourceType === 'json') {
        for (const oldLiv of oldLivreurs) {
          if (!nextLivreurs.includes(oldLiv)) {
            await deleteLivreurFromFirestore(oldLiv);
          }
        }
      }
    }
  };


  // ----------------------------------------------------
  // CRUD & Status Operations
  // ----------------------------------------------------
  // Create manual Invoice (Page 1 "+" clicked)
  const handleCreateInvoiceSubmit = (data: Omit<Invoice, 'id' | 'invoiceNumber' | 'status' | 'createdAt'> & { manualInvoiceNumber?: string }) => {
    // Determine last invoice sequence
    const nextNum = invoices.length + 1;
    const paddingNum = String(nextNum).padStart(3, '0');
    const invoiceNumber = data.manualInvoiceNumber?.trim() || `PE-2026-${paddingNum}`;
    
    const { manualInvoiceNumber, ...restData } = data;
    
    const newInvoice: Invoice = {
      ...restData,
      id: `inv-${Date.now()}`,
      invoiceNumber,
      status: 'En préparation',
      treatedByName: currentUserName || currentRole,
      createdAt: new Date().toISOString()
    };

    const updated = [newInvoice, ...invoices];
    saveInvoices(updated);
  };

  // Resolve live permissions for the currently logged-in account
  const currentEmployee = useMemo(() => {
    if (currentRole === 'Employeur') return null;
    return (
      employees.find(
        (emp) => emp.name.trim().toLowerCase() === currentUserName.trim().toLowerCase()
      ) || null
    );
  }, [employees, currentRole, currentUserName]);

  const canAccessSettings =
    currentRole === 'Employeur' || Boolean(currentEmployee?.permissions?.accessSettings);
  const canResetApp =
    currentRole === 'Employeur' || Boolean(currentEmployee?.permissions?.allowResetApp);
  const canEditInvoicesAndNotes =
    currentRole === 'Employeur' || Boolean(currentEmployee?.permissions?.editInvoicesAndNotes);
  const canViewInvoiceNotes =
    currentRole === 'Employeur' || Boolean(currentEmployee?.permissions?.viewInvoiceNotes);
  const isFullAdmin =
    currentRole === 'Employeur' ||
    (canAccessSettings && canResetApp && canEditInvoicesAndNotes && canViewInvoiceNotes);

  useEffect(() => {
    if (showSettings && !canAccessSettings) {
      setShowSettings(false);
    }
  }, [showSettings, canAccessSettings]);

  // Admin / authorized employee edit invoice handlers
  const handleOpenEditInvoice = (invoice: Invoice) => {
    if (!canEditInvoicesAndNotes) return;
    setEditingInvoice(invoice);
    setIsEditOpen(true);
  };

  const handleConfirmEditInvoice = async (updatedInvoice: Invoice) => {
    if (!canEditInvoicesAndNotes) return;
    const updated = invoices.map(inv => {
      if (inv.id === updatedInvoice.id) {
        return updatedInvoice;
      }
      return inv;
    });
    setInvoices(updated);
    localStorage.setItem('prince_ecom_invoices', JSON.stringify(updated));
    await saveInvoiceToFirestore(updatedInvoice);
  };

  const handleUpdateInvoicePhoto = async (invoiceId: string, photoUrl: string) => {
    const target = invoices.find(inv => inv.id === invoiceId);
    if (!target) return;
    const updatedInvoice: Invoice = {
      ...target,
      photoUrl: photoUrl || undefined
    };
    const updated = invoices.map(inv => (inv.id === invoiceId ? updatedInvoice : inv));
    setInvoices(updated);
    localStorage.setItem('prince_ecom_invoices', JSON.stringify(updated));
    await saveInvoiceToFirestore(updatedInvoice);
  };

  const handleUpdateAdminNote = async (invoiceId: string, adminNote: string) => {
    if (!canEditInvoicesAndNotes) return;
    const target = invoices.find(inv => inv.id === invoiceId);
    if (!target) return;
    const updatedInvoice: Invoice = {
      ...target,
      adminNote: adminNote.trim() ? adminNote.trim() : undefined
    };
    const updated = invoices.map(inv => (inv.id === invoiceId ? updatedInvoice : inv));
    setInvoices(updated);
    localStorage.setItem('prince_ecom_invoices', JSON.stringify(updated));
    await saveInvoiceToFirestore(updatedInvoice);
  };

  // Change individual order status from card dropdown
  const handleStatusChange = (id: string, newStatus: OrderStatus) => {
    const targetInv = invoices.find(inv => inv.id === id);
    if (!targetInv) return;

    // 1. In Page 1 (En préparation), when clicking 'En livraison', prompt for mandatory livreur name
    if (newStatus === 'En livraison' && targetInv.status === 'En préparation') {
      setLivraisonTargetInvoice(targetInv);
      setIsLivraisonOpen(true);
      return;
    }

    // 2. In ALL pages, when choosing status 'Payé', pop-up opens with prix d'achat and prix de vente
    if (newStatus === 'Payé') {
      setVendreTargetInvoice(targetInv);
      setIsVendreOpen(true);
      return;
    }

    const updated = invoices.map(inv => {
      if (inv.id === id) {
        return {
          ...inv,
          status: newStatus,
          // Propagate treatedBy to current role of the active user
          treatedBy: currentRole,
          treatedByName: currentUserName || currentRole
        };
      }
      return inv;
    });
    saveInvoices(updated);
  };

  // Page 2 -> "Livraison" handler
  const handleLivraisonSubmit = async (invoiceId: string, livreur: string, note: string) => {
    const updated = invoices.map(inv => {
      if (inv.id === invoiceId) {
        return {
          ...inv,
          status: 'En livraison' as OrderStatus,
          livreur: livreur,
          deliveryNote: note,
          treatedBy: currentRole,
          treatedByName: currentUserName || currentRole
        };
      }
      return inv;
    });
    saveInvoices(updated);
    if (livreur.trim()) {
      await saveLivreurToFirestore(livreur.trim());
    }
  };

  // Vendre / Paiement handler with prixVente and per-article prixAchat
  const handleVendreSubmit = (invoiceId: string, prixVente: number, prixAchat: number, updatedItems?: OrderItem[]) => {
    const updated = invoices.map(inv => {
      if (inv.id === invoiceId) {
        const itemsToSave = updatedItems || inv.items;
        const computedAchat = updatedItems
          ? updatedItems.reduce((sum, it) => sum + ((Number(it.purchasePrice) || 0) * Math.max(1, Number(it.qty) || 1)), 0)
          : prixAchat;
        return {
          ...inv,
          items: itemsToSave,
          status: 'Payé' as OrderStatus,
          totalEncaisse: prixVente,
          prixAchat: computedAchat,
          treatedBy: currentRole,
          treatedByName: currentUserName || currentRole
        };
      }
      return inv;
    });
    saveInvoices(updated);
  };

  // ----------------------------------------------------
  // Filtered List computations
  // ----------------------------------------------------
  const matchMainFilters = (inv: Invoice): boolean => {
    if (!isFullAdmin) return true;

    // 1. Collaborator filter
    if (mainEmployeeFilter !== 'tous') {
      if (mainEmployeeFilter === 'PrinceEcom') {
        if (inv.treatedBy !== 'Employeur' && inv.treatedByName !== 'PrinceEcom') {
          return false;
        }
      } else {
        if (inv.treatedByName !== mainEmployeeFilter) {
          return false;
        }
      }
    }

    // 2. Date / Duration filter
    if (mainDurationFilter !== 'tous') {
      const invDate = new Date(inv.createdAt);
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      if (mainDurationFilter === 'today') {
        if (invDate < todayStart) return false;
      } else if (mainDurationFilter === '7days') {
        const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
        if (invDate < sevenDaysAgo) return false;
      } else if (mainDurationFilter === '30days') {
        const thirtyDaysAgo = new Date(todayStart.getTime() - 30 * 24 * 60 * 60 * 1000);
        if (invDate < thirtyDaysAgo) return false;
      } else if (mainDurationFilter === 'this_month') {
        const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        if (invDate < firstOfMonth) return false;
      } else if (mainDurationFilter === 'custom') {
        if (mainStartDate) {
          const start = new Date(`${mainStartDate}T00:00:00`);
          if (invDate < start) return false;
        }
        if (mainEndDate) {
          const end = new Date(`${mainEndDate}T23:59:59.999`);
          if (invDate > end) return false;
        }
      }
    }

    return true;
  };

  // All invoices sorted newest first (used in Settings statistics & backup when accessSettings is granted)
  const allSortedInvoices = useMemo(() => {
    return [...invoices].sort((a, b) => {
      const timeA = new Date(a.createdAt || '').getTime() || 0;
      const timeB = new Date(b.createdAt || '').getTime() || 0;
      return timeB - timeA;
    });
  }, [invoices]);

  // First, filter by role/full-admin visibility and always keep most recent invoice on top & oldest at the bottom
  const visibleInvoices = useMemo(() => {
    const base = !isFullAdmin
      ? allSortedInvoices.filter(inv => inv.treatedByName === currentUserName)
      : allSortedInvoices;
    return base;
  }, [allSortedInvoices, isFullAdmin, currentUserName]);

  const searchedInvoices = useMemo(() => {
    return fuzzySearchInvoices(visibleInvoices, searchQuery, {
      includeAdminNote: canViewInvoiceNotes
    });
  }, [visibleInvoices, searchQuery, canViewInvoiceNotes]);

  // Invoices currently under En préparation (recent first)
  const preparationList = useMemo(() => {
    return searchedInvoices.filter(inv => inv.status === 'En préparation');
  }, [searchedInvoices]);
  
  // Page 1 filtered list (most recent first, oldest at the bottom)
  const sortedPage1List = useMemo(() => {
    return preparationList.filter(matchMainFilters);
  }, [preparationList, isFullAdmin, mainEmployeeFilter, mainDurationFilter, mainStartDate, mainEndDate]);

  // Invoices currently under En livraison
  const livraisonList = useMemo(() => {
    return searchedInvoices.filter(inv => inv.status === 'En livraison');
  }, [searchedInvoices]);

  // Page 2 filtered list
  const filteredPage2List = useMemo(() => {
    return livraisonList.filter(matchMainFilters);
  }, [livraisonList, isFullAdmin, mainEmployeeFilter, mainDurationFilter, mainStartDate, mainEndDate]);

  // Invoices currently under Livré
  const livreList = useMemo(() => {
    return searchedInvoices.filter(inv => inv.status === 'Livré');
  }, [searchedInvoices]);

  // Page 3 filtered list
  const filteredPage3List = useMemo(() => {
    return livreList.filter(matchMainFilters);
  }, [livreList, isFullAdmin, mainEmployeeFilter, mainDurationFilter, mainStartDate, mainEndDate]);

  // Invoices currently in Historique (Payé ou Annulé)
  const historiqueList = useMemo(() => {
    return searchedInvoices.filter(inv => inv.status === 'Payé' || inv.status === 'Annulé');
  }, [searchedInvoices]);

  // Page 4 filtered list
  const filteredPage4List = useMemo(() => {
    return historiqueList.filter(matchMainFilters);
  }, [historiqueList, isFullAdmin, mainEmployeeFilter, mainDurationFilter, mainStartDate, mainEndDate]);

  const activeFilteredCount =
    activeTab === 'En préparation'
      ? sortedPage1List.length
      : activeTab === 'En livraison'
        ? filteredPage2List.length
        : activeTab === 'Livré'
          ? filteredPage3List.length
          : filteredPage4List.length;

  // Current page counter badges (memoized)
  const badgePrep = useMemo(() => visibleInvoices.filter(inv => inv.status === 'En préparation').length, [visibleInvoices]);
  const badgeLiv = useMemo(() => visibleInvoices.filter(inv => inv.status === 'En livraison').length, [visibleInvoices]);
  const badgeLivre = useMemo(() => visibleInvoices.filter(inv => inv.status === 'Livré').length, [visibleInvoices]);
  const badgeHistorique = useMemo(() => visibleInvoices.filter(inv => inv.status === 'Payé' || inv.status === 'Annulé').length, [visibleInvoices]);

  if (!isLoggedIn) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-zinc-50 dark:bg-zinc-950 pt-[calc(3.75rem+env(safe-area-inset-top))] sm:pt-[calc(4.75rem+env(safe-area-inset-top))] pb-28 text-zinc-900 dark:text-zinc-100 font-sans transition-colors duration-200">
      
      {/* 1. Main Header with Role Selection Controls */}
      <header className="fixed top-0 left-0 right-0 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:pt-[env(safe-area-inset-top)] bg-white/95 dark:bg-zinc-900/95 border-b border-zinc-200 dark:border-zinc-800/80 z-40 transition-all duration-150 shadow-xs">
        <div className="w-full max-w-3xl lg:max-w-4xl mx-auto px-3 sm:px-6 py-1.5 sm:py-2.5">
          <div className="flex flex-row justify-between items-center gap-1.5 sm:gap-3">
            
            {/* Logo and Name with literal title as logo */}
            <div className="flex items-center space-x-1.5 sm:space-x-3">
              <div className="flex items-center bg-[#171b34] px-2 py-1.5 sm:px-4 sm:py-3 rounded-lg sm:rounded-xl border border-[#f8ef1d]/85 shadow-md shadow-[#171b34]/25 select-none shrink-0">
                {/* Text design matching logo structure */}
                <div className="flex flex-col select-none leading-none">
                  <span className="text-[10px] sm:text-[14px] font-sans font-black tracking-[0.2em] text-white uppercase leading-none">
                    PRINCE
                  </span>
                  <span className="text-[8px] sm:text-[11px] font-black tracking-[0.14em] text-[#f8ef1d] uppercase mt-0.5 sm:mt-1 leading-none">
                    ECOM
                  </span>
                </div>
              </div>
              
              <div className="hidden sm:block">
                <span className="text-[10px] sm:text-xs font-bold text-zinc-500 uppercase tracking-wider block">
                  Gestion des Commandes
                </span>
              </div>
            </div>

            {/* Role Switcher & System Reset Actions */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-3 shrink-1 min-w-0">
              {/* Reset action button */}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="p-1.5 sm:p-2 text-zinc-400 hover:text-amber-500 bg-zinc-100 dark:bg-zinc-900/40 hover:bg-zinc-200 dark:hover:bg-zinc-850 rounded-lg sm:rounded-xl transition cursor-pointer shrink-0"
                title="Actualiser l'application"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {/* Main Settings button displayed to Employer or authorized employees */}
              {canAccessSettings && (
                <button
                  type="button"
                  id="btn-settings-toggle"
                  onClick={() => setShowSettings(!showSettings)}
                  className={`px-2 py-1.5 sm:px-3.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-black transition flex items-center space-x-1 cursor-pointer border shadow-3xs shrink-0 ${
                    showSettings 
                      ? 'bg-[#171b34] text-[#f8ef1d] border-[#f8ef1d]/80' 
                      : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-350 hover:bg-zinc-50'
                  }`}
                >
                  <Settings className={`w-3.5 h-3.5 ${showSettings ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                  <span className="hidden min-[480px]:inline">Paramètres</span>
                </button>
              )}

              {/* Secure Logged Identity User Info Block */}
              <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
                <div className="flex items-center space-x-1 sm:space-x-1.5 bg-zinc-100 dark:bg-zinc-900/40 px-2 py-1.5 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl border border-zinc-200 dark:border-zinc-850">
                  {isFullAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                  <span className="text-[10px] sm:text-xs font-bold text-zinc-700 dark:text-zinc-200 truncate max-w-[90px] min-[400px]:max-w-[140px]">
                    {currentUserName}
                  </span>
                </div>

                <button
                  type="button"
                  id="header-logout-btn"
                  onClick={handleLogout}
                  className="p-1.5 sm:p-2 text-rose-500 hover:text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg sm:rounded-xl transition cursor-pointer shrink-0 flex items-center space-x-1"
                  title="Se déconnecter"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-black hidden sm:inline">Quitter</span>
                </button>
              </div>
            </div>

          </div>


        </div>
      </header>

      {/* 2. Page Area Container */}
      <main className="w-full max-w-3xl mx-auto px-3 sm:px-4 mt-4 sm:mt-6 pb-24 space-y-6">

        {showSettings && canAccessSettings ? (
          <SettingsPane
            employees={employees}
            invoices={allSortedInvoices}
            livreurs={livreurs}
            setIsCreateEmployeeOpen={setIsCreateEmployeeOpen}
            activeSettingsTab={activeSettingsTab}
            setActiveSettingsTab={setActiveSettingsTab}
            setShowSettings={setShowSettings}
            formatDZD={formatDZD}
            onClearAllData={handleClearAllData}
            saveEmployees={saveEmployees}
            onUpdateEmployee={handleUpdateEmployee}
            onDeleteEmployee={handleDeleteEmployee}
            onImportData={handleImportData}
            canResetApp={canResetApp}
            currentEmployeePassword={currentEmployee ? (currentEmployee.password || '123') : undefined}
          />
        ) : (
          <>
            {/* ----------------- SEARCH & FILTERS ROW ----------------- */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5 shadow-2xs space-y-2.5">
          
          {/* Universal Fuzzy Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              placeholder="Rechercher (Client, Adresse, Article, Note, PE-2026...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8.5 pr-4 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/10 focus:border-amber-550/60 transition"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-[10px] text-zinc-400 hover:text-zinc-650 cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>

          {/* Filters Bar from Statistics (Affiché uniquement pour le compte Employeur / accès complet) */}
          {isFullAdmin && (
            <div className={`bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-2xs transition-all ${isMainFiltersExpanded ? 'p-4 space-y-3' : 'px-3 py-2'}`}>
              <button
                type="button"
                onClick={() => setIsMainFiltersExpanded(prev => !prev)}
                className={`w-full flex items-center justify-between gap-2 cursor-pointer text-left ${isMainFiltersExpanded ? 'pb-2 border-b border-zinc-150 dark:border-zinc-800' : ''}`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#f8ef1d] shrink-0" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-800 dark:text-zinc-200 truncate">
                    Filtres de recherche et de période
                  </h4>
                  {!isMainFiltersExpanded && (mainEmployeeFilter !== 'tous' || mainDurationFilter !== 'tous') && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      ({activeFilteredCount})
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  <span>{isMainFiltersExpanded ? 'Réduire' : 'Agrandir'}</span>
                  {isMainFiltersExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              {isMainFiltersExpanded && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Filter 1: Nom d'employé */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                        Filtrer par collaborateur
                      </label>
                      <select
                        value={mainEmployeeFilter}
                        onChange={(e) => setMainEmployeeFilter(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none font-medium cursor-pointer"
                      >
                        <option value="tous">Tous les intervenants</option>
                        <option value="PrinceEcom">PrinceEcom (Employeur)</option>
                        {employees.map(emp => (
                          <option key={emp.id} value={emp.name}>{emp.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Filter 2: Date ou Durée */}
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                        Période temporelle
                      </label>
                      <select
                        value={mainDurationFilter}
                        onChange={(e) => setMainDurationFilter(e.target.value)}
                        className="w-full bg-white dark:bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none font-medium cursor-pointer"
                      >
                        <option value="tous">Toutes les dates</option>
                        <option value="today">Aujourd'hui</option>
                        <option value="7days">7 derniers jours</option>
                        <option value="30days">30 derniers jours</option>
                        <option value="this_month">Ce mois-ci</option>
                        <option value="custom">Période personnalisée 📅</option>
                      </select>
                    </div>

                    {/* Filter 3: Custom Date Range (Conditional) */}
                    {mainDurationFilter === 'custom' && (
                      <div className="space-y-1 grid grid-cols-2 gap-2 animate-fadeIn">
                        <div>
                          <label className="block text-[10px] font-black text-zinc-550 dark:text-zinc-400 uppercase tracking-widest mb-1">
                            Date début
                          </label>
                          <input
                            type="date"
                            value={mainStartDate}
                            onChange={(e) => setMainStartDate(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-zinc-550 dark:text-zinc-400 uppercase tracking-widest mb-1">
                            Date fin
                          </label>
                          <input
                            type="date"
                            value={mainEndDate}
                            onChange={(e) => setMainEndDate(e.target.value)}
                            className="w-full bg-white dark:bg-zinc-950 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {(mainEmployeeFilter !== 'tous' || mainDurationFilter !== 'tous') && (
                    <div className="pt-2 flex justify-between items-center text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider">
                      <span>📌 Filtres actifs : {activeFilteredCount} facture(s) correspondante(s)</span>
                      <button
                        type="button"
                        onClick={() => {
                          setMainEmployeeFilter('tous');
                          setMainDurationFilter('tous');
                          setMainStartDate('');
                          setMainEndDate('');
                        }}
                        className="text-[10px] font-bold text-rose-500 hover:text-rose-600 underline cursor-pointer uppercase tracking-wider transition"
                      >
                        Réinitialiser les filtres
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

        </div>

        {/* ----------------- PAGE CONTENTS ----------------- */}

        {/* PAGE 1: En préparation */}
        {activeTab === 'En préparation' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">En cours de préparation</h2>
                <span className="text-xs bg-amber-100 dark:bg-amber-955 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-lg font-bold font-mono">
                  {preparationList.length}
                </span>
              </div>
              {searchQuery && (
                <p className="text-xs text-zinc-400">Filtre actif : "{searchQuery}"</p>
              )}
            </div>

            {sortedPage1List.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-xl p-8 text-center border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Aucune commande en préparation trouvée.</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Cliquez sur le bouton "+" en bas à droite pour créer votre première facture !</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sortedPage1List.map((invoice) => (
                  <InvoiceCard 
                    key={invoice.id} 
                    invoice={invoice} 
                    onStatusChange={handleStatusChange}
                    currentRole={currentRole}
                    canEditInvoicesAndNotes={canEditInvoicesAndNotes}
                    canViewInvoiceNotes={canViewInvoiceNotes}
                    onEditInvoice={handleOpenEditInvoice}
                    onUpdatePhoto={handleUpdateInvoicePhoto}
                    onUpdateAdminNote={handleUpdateAdminNote}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PAGE 2: En livraison */}
        {activeTab === 'En livraison' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Truck className="w-5 h-5 text-blue-500" />
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Suivi des Livraisons</h2>
                <span className="text-xs bg-blue-100 dark:bg-blue-955 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-lg font-bold font-mono">
                  {livraisonList.length}
                </span>
              </div>
            </div>

            {filteredPage2List.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-xl p-8 text-center border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Aucune facture en cours de livraison trouvée.</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Associez un livreur à une facture "En préparation" à l'aide du bouton "+" pour la faire basculer ici.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPage2List.map((invoice) => (
                  <InvoiceCard 
                    key={invoice.id} 
                    invoice={invoice} 
                    onStatusChange={handleStatusChange}
                    currentRole={currentRole}
                    canEditInvoicesAndNotes={canEditInvoicesAndNotes}
                    canViewInvoiceNotes={canViewInvoiceNotes}
                    onEditInvoice={handleOpenEditInvoice}
                    onUpdatePhoto={handleUpdateInvoicePhoto}
                    onUpdateAdminNote={handleUpdateAdminNote}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PAGE 3: Livré */}
        {activeTab === 'Livré' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Commandes Livrées (Livré)</h2>
                <span className="text-xs bg-blue-50 dark:bg-zinc-900 text-blue-600 dark:text-blue-450 px-2 py-0.5 rounded-lg font-bold font-mono border border-blue-200 dark:border-zinc-800">
                  {livreList.length}
                </span>
              </div>
              
              {isFullAdmin && mainEmployeeFilter !== 'tous' && (
                <p className="text-xs text-zinc-400">Traité par : <span className="font-bold">{mainEmployeeFilter}</span></p>
              )}
            </div>

            {filteredPage3List.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-xl p-8 text-center border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Aucune commande livrée trouvée.</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Changez le statut d'une commande "En livraison" à "Livré" pour l'afficher ici.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPage3List.map((invoice) => (
                  <InvoiceCard 
                    key={invoice.id} 
                    invoice={invoice} 
                    onStatusChange={handleStatusChange}
                    currentRole={currentRole}
                    canEditInvoicesAndNotes={canEditInvoicesAndNotes}
                    canViewInvoiceNotes={canViewInvoiceNotes}
                    isPayPage={true}
                    onEditInvoice={handleOpenEditInvoice}
                    onUpdatePhoto={handleUpdateInvoicePhoto}
                    onUpdateAdminNote={handleUpdateAdminNote}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PAGE 4: Historique */}
        {activeTab === 'Historique' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <History className="w-5 h-5 text-zinc-550 dark:text-zinc-400" />
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Historique des Factures (Payé & Annulé)</h2>
                <span className="text-xs bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 px-2 py-0.5 rounded-lg font-bold font-mono border border-zinc-200 dark:border-zinc-850">
                  {historiqueList.length}
                </span>
              </div>
              
              {isFullAdmin && mainEmployeeFilter !== 'tous' && (
                <p className="text-xs text-zinc-400">Traité par : <span className="font-bold">{mainEmployeeFilter}</span></p>
              )}
            </div>

            {/* Total summary board for Historique */}
            {filteredPage4List.length > 0 && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row justify-between items-center gap-3">
                <div className="flex items-center space-x-2.5">
                  <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">Bénéfice Réglé ({isFullAdmin && mainEmployeeFilter !== 'tous' ? `Filtre ${mainEmployeeFilter}` : 'Général'})</p>
                    <p className="text-xs text-zinc-400">Calculé en Dinar Algérien (DZD/DA)</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-450">
                    {formatDZD(filteredPage4List.reduce((acc, curr) => {
                      if (curr.status !== 'Payé') return acc;
                      const itemsTotal = (curr.items || []).reduce((s, it) => s + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);
                      const computedTotal = Math.max(0, itemsTotal - (curr.discount || 0));
                      const vente = curr.totalEncaisse ?? computedTotal;
                      const achat = Number(curr.prixAchat) || 0;
                      return acc + (vente - achat);
                    }, 0))}
                  </p>
                </div>
              </div>
            )}

            {filteredPage4List.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-xl p-8 text-center border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Aucune facture archivée dans l'historique.</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">Les factures annulées ou payées s'afficheront directement ici.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPage4List.map((invoice) => (
                  <InvoiceCard 
                    key={invoice.id} 
                    invoice={invoice} 
                    onStatusChange={handleStatusChange}
                    currentRole={currentRole}
                    canEditInvoicesAndNotes={canEditInvoicesAndNotes}
                    canViewInvoiceNotes={canViewInvoiceNotes}
                    isPayPage={true}
                    onEditInvoice={handleOpenEditInvoice}
                    onUpdatePhoto={handleUpdateInvoicePhoto}
                    onUpdateAdminNote={handleUpdateAdminNote}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </>
    )}
      </main>

      {/* ----------------- 3. FLOATING ACTION BUTTONS (FAB) ----------------- */}
      
      {/* Page 1 (En préparation): Bottom-right FAB button */}
      {activeTab === 'En préparation' && !showSettings && (
        <div className="fixed bottom-24 right-6 z-30">
          <button
            type="button"
            id="fab-create-invoice"
            onClick={() => setIsCreateOpen(true)}
            className="w-14 h-14 rounded-full bg-amber-600 hover:bg-amber-700 text-white flex items-center justify-center shadow-lg shadow-amber-600/35 hover:scale-105 active:scale-95 transition duration-200 cursor-pointer"
            title="Créer une Facture de Vente"
          >
            <Plus className="w-7 h-7" />
          </button>
        </div>
      )}

      {/* Page 2 (En livraison): Bottom-right FAB button */}
      {/* ROLE RESTRICTION: This button gives option to initiate Delivery or Direct Sale. */}
      {activeTab === 'En livraison' && !showSettings && (
        <div className="fixed bottom-24 right-6 z-30 flex flex-col items-end space-y-3">
          
          {/* Expandable sub-buttons overlay */}
          {showPage2SubMenu && (
            <div className="flex flex-col items-end space-y-2 mb-2 animate-fadeIn">
              {/* Option 1: Livraison */}
              <button
                type="button"
                id="fab-livraison"
                onClick={() => {
                  setLivraisonTargetInvoice(null);
                  setIsLivraisonOpen(true);
                  setShowPage2SubMenu(false);
                }}
                className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl shadow-md text-xs font-bold transition duration-150 cursor-pointer"
              >
                <Truck className="w-4 h-4" />
                <span>Livraison (Prép ➔ Livrer)</span>
              </button>

              {/* Option 2: Vendre */}
              <button
                type="button"
                id="fab-vendre"
                onClick={() => {
                  setVendreTargetInvoice(null);
                  setIsVendreOpen(true);
                  setShowPage2SubMenu(false);
                }}
                className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl shadow-md text-xs font-bold transition duration-150 cursor-pointer"
              >
                <DollarSign className="w-4 h-4" />
                <span>Vendre (Prép ➔ Payé)</span>
              </button>
            </div>
          )}

          {/* Core Toggle FAB button */}
          <button
            type="button"
            id="fab-page2-toggle"
            onClick={() => setShowPage2SubMenu(!showPage2SubMenu)}
            className="w-14 h-14 rounded-full bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition duration-200 cursor-pointer"
            title="Options de livraison et vente"
          >
            <Plus className={`w-7 h-7 transition-transform duration-200 ${showPage2SubMenu ? 'rotate-45' : ''}`} />
          </button>
        </div>
      )}


      {/* ----------------- 4. PINNED BOTTOM NAVIGATION BAR ----------------- */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-zinc-900/95 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-around px-4 z-40 shadow-xl transition-all duration-200">
        <div className="w-full max-w-lg mx-auto flex justify-between items-center">
          
          {/* Tab 1: En préparation */}
          <button
            type="button"
            id="nav-tab-prep"
            onClick={() => {
              setActiveTab('En préparation');
              setShowPage2SubMenu(false);
              setShowSettings(false); // Return from Settings to Dashboard
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-3 rounded-2xl transition cursor-pointer relative ${
              activeTab === 'En préparation' && !showSettings
                ? 'text-amber-600 dark:text-amber-400 font-bold' 
                : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
            }`}
          >
            <div className="relative">
              <Clock className="w-5 h-5 mb-1" />
              {badgePrep > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-amber-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.2 min-w-[16px] text-center">
                  {badgePrep}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight">Préparation</span>
            {activeTab === 'En préparation' && !showSettings && (
              <span className="absolute bottom-0 w-8 h-0.75 bg-amber-550 rounded-full" />
            )}
          </button>

          {/* Tab 2: En livraison */}
          <button
            type="button"
            id="nav-tab-livr"
            onClick={() => {
              setActiveTab('En livraison');
              setShowPage2SubMenu(false);
              setShowSettings(false); // Return from Settings to Dashboard
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-3 rounded-2xl transition cursor-pointer relative ${
              activeTab === 'En livraison' && !showSettings
                ? 'text-blue-600 dark:text-blue-400 font-bold' 
                : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
            }`}
          >
            <div className="relative">
              <Truck className="w-5 h-5 mb-1" />
              {badgeLiv > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-blue-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.2 min-w-[16px] text-center">
                  {badgeLiv}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight">En livraison</span>
            {activeTab === 'En livraison' && !showSettings && (
              <span className="absolute bottom-0 w-8 h-0.75 bg-blue-550 rounded-full" />
            )}
          </button>

          {/* Tab 3: Livré */}
          <button
            type="button"
            id="nav-tab-livre"
            onClick={() => {
              setActiveTab('Livré');
              setShowPage2SubMenu(false);
              setShowSettings(false); // Return from Settings to Dashboard
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-3 rounded-2xl transition cursor-pointer relative ${
              activeTab === 'Livré' && !showSettings
                ? 'text-blue-600 dark:text-blue-400 font-bold' 
                : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
            }`}
          >
            <div className="relative">
              <CheckCircle className="w-5 h-5 mb-1" />
              {badgeLivre > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-blue-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.2 min-w-[16px] text-center">
                  {badgeLivre}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight">Livré</span>
            {activeTab === 'Livré' && !showSettings && (
              <span className="absolute bottom-0 w-8 h-0.75 bg-blue-550 rounded-full" />
            )}
          </button>

          {/* Tab 4: Historique */}
          <button
            type="button"
            id="nav-tab-historique"
            onClick={() => {
              setActiveTab('Historique');
              setShowPage2SubMenu(false);
              setShowSettings(false); // Return from Settings to Dashboard
            }}
            className={`flex flex-col items-center justify-center flex-1 py-1 px-3 rounded-2xl transition cursor-pointer relative ${
              activeTab === 'Historique' && !showSettings
                ? 'text-emerald-600 dark:text-emerald-400 font-bold' 
                : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-350'
            }`}
          >
            <div className="relative">
              <History className="w-5 h-5 mb-1" />
              {badgeHistorique > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-emerald-500 text-white text-[9px] font-black rounded-full px-1.5 py-0.2 min-w-[16px] text-center">
                  {badgeHistorique}
                </span>
              )}
            </div>
            <span className="text-[10px] tracking-tight">Historique</span>
            {activeTab === 'Historique' && !showSettings && (
              <span className="absolute bottom-0 w-8 h-0.75 bg-emerald-555 rounded-full" />
            )}
          </button>

        </div>
      </nav>

      {/* ----------------- 5. DIALOGS / POP-UPS MODALS ----------------- */}
      
      {/* 5.1 Create Invoice Dialog (Page 1 FAB "+" click) */}
      <CreateInvoiceModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateInvoiceSubmit}
        currentRole={currentRole}
      />

      {/* 5.2 Expédier livraison dialog */}
      <LivraisonModal
        isOpen={isLivraisonOpen}
        onClose={() => {
          setIsLivraisonOpen(false);
          setLivraisonTargetInvoice(null);
        }}
        preparationInvoices={visibleInvoices.filter(i => i.status === 'En préparation')}
        targetInvoice={livraisonTargetInvoice}
        onSubmit={handleLivraisonSubmit}
        livreurs={livreurs}
      />

      {/* 5.3 Encaisser vente dialog (Pop-up avec Prix d'achat et Prix de vente) */}
      <VendreModal
        isOpen={isVendreOpen}
        onClose={() => {
          setIsVendreOpen(false);
          setVendreTargetInvoice(null);
        }}
        preparationInvoices={visibleInvoices.filter(i => i.status !== 'Payé')}
        targetInvoice={vendreTargetInvoice}
        onSubmit={handleVendreSubmit}
      />

      {/* 5.4. Create Employee Dialog Popup */}
      <CreateEmployeeModal
        isOpen={isCreateEmployeeOpen}
        onClose={() => setIsCreateEmployeeOpen(false)}
        onSubmit={handleCreateEmployeeSubmit}
      />

      {/* 5.5. Edit Invoice Dialog Popup (Admin Only) */}
      <EditInvoiceModal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          setEditingInvoice(null);
        }}
        invoice={editingInvoice}
        onConfirm={handleConfirmEditInvoice}
      />

    </div>
  );
}
