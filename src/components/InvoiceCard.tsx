/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Phone, MapPin, Package, Calendar, User, ChevronDown, ChevronUp, Truck, DollarSign, Award, Pencil, FileText, Camera, Image as ImageIcon, StickyNote, Check, X } from 'lucide-react';
import { Invoice, OrderStatus, STATUS_COLORS, UserRole } from '../types';
import { formatDZD, compressImageFile } from '../utils';
import PhotoModal from './PhotoModal';

interface InvoiceCardProps {
  key?: string;
  invoice: Invoice;
  onStatusChange: (id: string, newStatus: OrderStatus) => void;
  onEditInvoice?: (invoice: Invoice) => void;
  onUpdatePhoto?: (id: string, photoUrl: string) => void;
  onUpdateAdminNote?: (id: string, adminNote: string) => void;
  // To show role info if relevant or audit trail
  currentRole?: UserRole;
  canEditInvoicesAndNotes?: boolean;
  canViewInvoiceNotes?: boolean;
  isPayPage?: boolean;
}

function InvoiceCard({
  invoice,
  onStatusChange,
  onEditInvoice,
  onUpdatePhoto,
  onUpdateAdminNote,
  currentRole,
  canEditInvoicesAndNotes,
  canViewInvoiceNotes,
  isPayPage = false
}: InvoiceCardProps) {
  const allowEditInvoicesAndNotes = canEditInvoicesAndNotes ?? (currentRole === 'Employeur');
  const allowViewInvoiceNotes = canViewInvoiceNotes ?? (currentRole === 'Employeur');
  const [isExpanded, setIsExpanded] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [isPhotoOpen, setIsPhotoOpen] = useState(false);
  const [isNoteEditing, setIsNoteEditing] = useState(false);
  const [noteDraft, setNoteDraft] = useState(invoice.adminNote || '');
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const totalArticlesQty = (invoice.items || []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const itemsTotal = (invoice.items || []).reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 1)), 0);
  const totalAmount = Math.max(0, itemsTotal - (invoice.discount || 0));
  const initials = invoice.clientName
    .split(' ')
    .map((word) => word[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const formattedDate = new Date(invoice.createdAt || Date.now()).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });

  const statuses: OrderStatus[] = invoice.status === 'En préparation' 
    ? ['En préparation', 'En livraison', 'Payé', 'Annulé'] 
    : invoice.status === 'En livraison' || invoice.status === 'Livré'
      ? ['En livraison', 'Livré', 'Payé', 'Annulé']
      : ['En préparation', 'En livraison', 'Livré', 'Payé', 'Annulé'];

  const handleStatusSelect = (status: OrderStatus) => {
    onStatusChange(invoice.id, status);
    setDropdownOpen(false);
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUpdatePhoto) return;
    try {
      const compressed = await compressImageFile(file);
      onUpdatePhoto(invoice.id, compressed);
    } catch (err) {
      console.error('Erreur compression image:', err);
    } finally {
      e.target.value = '';
      setCameraMenuOpen(false);
    }
  };

  const activeColors = STATUS_COLORS[invoice.status];

  return (
    <div 
      id={`invoice-${invoice.id}`}
      className={`bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 shadow-xs hover:shadow-xs hover:border-zinc-300 dark:hover:border-zinc-750 transition duration-150 flex flex-col space-y-2.5 relative ${dropdownOpen || cameraMenuOpen ? 'z-50' : ''}`}
    >
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-805 pb-2">
        {/* Invoice Number, Date and User Badge */}
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="flex items-center space-x-1.5 flex-wrap gap-y-0.5">
            <span className="text-[9px] font-semibold text-zinc-400 dark:text-zinc-500 bg-zinc-100 dark:bg-zinc-800/60 px-1.5 py-0.5 rounded shrink-0 font-sans">
              {formattedDate}
            </span>
            <span className="text-[11px] font-mono font-bold text-zinc-400 dark:text-zinc-500">
              {invoice.invoiceNumber}
            </span>
            <span className="text-[9px] bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 px-1.5 py-0.5 rounded font-semibold shrink-0">
              {invoice.treatedByName || invoice.treatedBy}
            </span>
          </div>
          
          <h3 className="text-sm font-black tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 leading-tight truncate">
            <span className="w-5.5 h-5.5 rounded bg-[#171b34] text-[#f8ef1d] flex items-center justify-center font-bold text-[10px] shrink-0 border border-[#f8ef1d]/20 shadow-xs">
              {initials}
            </span>
            <span className="truncate">{invoice.clientName}</span>
          </h3>
        </div>

        {/* Custom Pinned Dropdown Status Button Selector */}
        <div className={`relative shrink-0 flex items-center gap-1.5 ${dropdownOpen || cameraMenuOpen ? 'z-50' : 'z-20'}`}>
          {/* Hidden Inputs for Camera & Gallery */}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            ref={cameraInputRef}
            onChange={handlePhotoSelected}
            className="hidden"
          />
          <input
            type="file"
            accept="image/*"
            ref={galleryInputRef}
            onChange={handlePhotoSelected}
            className="hidden"
          />

          {/* Petit icône facture qui ouvre la photo si enregistrée */}
          {invoice.photoUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsPhotoOpen(true);
              }}
              title="Voir la photo de la facture / bon"
              className="p-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/60 hover:scale-105 transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Bouton Caméra (affiché pour tous les utilisateurs : Employeur et Employés) */}
          {onUpdatePhoto && (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDropdownOpen(false);
                  setCameraMenuOpen(!cameraMenuOpen);
                }}
                title={invoice.photoUrl ? "Modifier / importer la photo de la facture" : "Prendre / importer une photo de la facture"}
                className={`p-1 rounded-lg transition cursor-pointer ${
                  invoice.photoUrl
                    ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                    : 'text-zinc-400 hover:text-amber-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
              </button>

              {cameraMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setCameraMenuOpen(false)} />
                  <div className="absolute top-full right-0 mt-1.5 w-48 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 shadow-xl overflow-hidden z-50">
                    <div className="p-1 space-y-0.5">
                      <div className="text-[9px] uppercase tracking-wider font-semibold text-zinc-400 px-2 py-0.5">
                        Photo facture
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCameraMenuOpen(false);
                          cameraInputRef.current?.click();
                        }}
                        className="w-full flex items-center space-x-2 px-2 py-1.5 text-[11px] rounded text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition text-left cursor-pointer font-medium"
                      >
                        <Camera className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>Prendre une photo</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCameraMenuOpen(false);
                          galleryInputRef.current?.click();
                        }}
                        className="w-full flex items-center space-x-2 px-2 py-1.5 text-[11px] rounded text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition text-left cursor-pointer font-medium"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span>Importer de la galerie</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Edit Pencil Icon - Admin ou employé autorisé */}
          {allowEditInvoicesAndNotes && onEditInvoice && (
            <button
              type="button"
              onClick={() => onEditInvoice(invoice)}
              title="Modifier la facture"
              className="p-1 rounded-lg text-zinc-400 hover:text-amber-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}

          {invoice.status === 'Payé' ? (
            <button
              type="button"
              onClick={() => onStatusChange(invoice.id, 'Payé')}
              title="Cliquer pour afficher ou modifier les montants (prix d'achat / vente)"
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg border ${activeColors.bg} ${activeColors.text} ${activeColors.border} text-[11px] font-black shadow-2xs hover:opacity-85 transition cursor-pointer`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              <span>{invoice.status}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className={`flex items-center justify-between space-x-1 px-2 py-1 rounded-lg border ${activeColors.bg} ${activeColors.text} ${activeColors.border} text-[11px] font-bold hover:opacity-90 transition shadow-2xs cursor-pointer focus:outline-none`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              <span>{invoice.status}</span>
              <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>
          )}

          {dropdownOpen && invoice.status !== 'Payé' && (
            <>
              {/* Overlay background to dismiss */}
              <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
              
              <div className="absolute top-full right-0 mt-1.5 w-44 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-805 shadow-xl overflow-hidden z-50">
                <div className="p-1 space-y-0.5">
                  <div className="text-[9px] uppercase tracking-wider font-semibold text-zinc-400 px-2 py-0.5">
                    Statut
                  </div>
                  {statuses.map((s) => {
                    const sc = STATUS_COLORS[s];
                    const isSelected = invoice.status === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleStatusSelect(s)}
                        className={`w-full flex items-center justify-between px-2 py-1.5 text-[11px] rounded transition text-left cursor-pointer ${
                          isSelected 
                            ? 'bg-zinc-100 dark:bg-zinc-900 font-bold text-zinc-900 dark:text-zinc-100' 
                            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                        }`}
                      >
                        <div className="flex items-center space-x-1.5">
                          <span className={`w-1.5 h-1.5 rounded-full ${sc.text} bg-current`} />
                          <span>{s === 'Annulé' ? 'Annuler' : s}</span>
                        </div>
                        {isSelected && <span className="text-[9px] text-zinc-400">Actif</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Client Contact Info Section */}
      <div className="bg-zinc-50 dark:bg-zinc-950/20 border border-zinc-100 dark:border-zinc-805 rounded-lg p-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center space-x-2 text-zinc-700 dark:text-zinc-300">
          <Phone className="w-3 h-3 text-zinc-400 shrink-0" />
          <a href={`tel:${invoice.clientPhone}`} className="hover:underline hover:text-amber-500 font-mono">
            {invoice.clientPhone}
          </a>
        </div>
        <div className="flex items-start space-x-2 text-zinc-700 dark:text-zinc-300">
          <MapPin className="w-3 h-3 text-zinc-400 mt-0.5 shrink-0" />
          <span className="line-clamp-1">{invoice.clientAddress}</span>
        </div>
      </div>

      {/* Conditionally Display Delivery details if En livraison / Livré */}
      {(invoice.livreur || invoice.deliveryNote) && (
        <div className="p-2 bg-blue-50/30 dark:bg-blue-950/10 border border-blue-105 dark:border-blue-950/25 rounded-lg flex items-start gap-2">
          <Truck className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-[11px]">
            <p className="font-semibold text-blue-800 dark:text-blue-300">
              Livreur : <span className="font-bold">{invoice.livreur}</span>
            </p>
            {invoice.deliveryNote && (
              <p className="text-blue-600 dark:text-blue-400 italic text-[10px] leading-tight line-clamp-1">
                "{invoice.deliveryNote}"
              </p>
            )}
          </div>
        </div>
      )}

      {/* Conditionally Display Sale details if Paye */}
      {invoice.status === 'Payé' && (
        <div className="p-2 bg-emerald-50/30 dark:bg-emerald-950/10 border border-emerald-150/50 dark:border-emerald-950/25 rounded-lg flex flex-col gap-1 text-[11px]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">Prix de vente :</span>
            </div>
            <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-xs">
              {formatDZD(invoice.totalEncaisse ?? totalAmount)}
            </span>
          </div>
          {typeof invoice.prixAchat === 'number' && invoice.prixAchat > 0 && (
            <div className="flex items-center justify-between text-[10.5px] text-zinc-500 pt-0.5 border-t border-emerald-100/40 dark:border-emerald-950/30">
              <span>Prix d'achat : <span className="font-bold font-mono text-zinc-700 dark:text-zinc-300">{formatDZD(invoice.prixAchat)}</span></span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                Bénéfice : +{formatDZD((invoice.totalEncaisse ?? totalAmount) - invoice.prixAchat)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Order Items Container */}
      <div className="border-t border-zinc-100 dark:border-zinc-800 pt-2">
        <div className="w-full flex items-center justify-between gap-2 py-0.5">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center space-x-1.5 text-[11px] font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition focus:outline-none cursor-pointer min-w-0"
          >
            <Package className="w-3 h-3 text-zinc-400 shadow-3xs shrink-0" />
            <span className="truncate">
              {totalArticlesQty} article{totalArticlesQty > 1 ? 's' : ''} ({formatDZD(totalAmount)})
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {/* (note %) button right in front of Détails */}
            {allowEditInvoicesAndNotes && onUpdateAdminNote && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setNoteDraft(invoice.adminNote || '');
                  setIsNoteEditing((prev) => !prev);
                }}
                title="Note % (Pourcentage employés & transport)"
                className={`flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer border ${
                  invoice.adminNote
                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 hover:bg-amber-100'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:text-amber-600'
                }`}
              >
                <StickyNote className="w-2.5 h-2.5" />
                <span>note %</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex items-center space-x-0.5 text-[10px] font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition focus:outline-none cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <span>Cacher</span>
                  <ChevronUp className="w-3 h-3" />
                </>
              ) : (
                <>
                  <span>Détails</span>
                  <ChevronDown className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Saved (note %) preview when authorized to view notes */}
        {allowViewInvoiceNotes && !isNoteEditing && invoice.adminNote && (
          <div
            onClick={() => {
              if (!allowEditInvoicesAndNotes || !onUpdateAdminNote) return;
              setNoteDraft(invoice.adminNote || '');
              setIsNoteEditing(true);
            }}
            className={`mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-[10.5px] text-amber-900 dark:text-amber-200 transition ${
              allowEditInvoicesAndNotes && onUpdateAdminNote
                ? 'cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30'
                : ''
            }`}
            title={allowEditInvoicesAndNotes ? "Cliquer pour modifier la note %" : "Note %"}
          >
            <div className="flex items-center justify-between gap-1.5 mb-0.5">
              <span className="font-black uppercase tracking-wider text-[9px] text-amber-700 dark:text-amber-400">
                note %
              </span>
              {allowEditInvoicesAndNotes && <Pencil className="w-2.5 h-2.5 text-amber-600/70" />}
            </div>
            <p className="whitespace-pre-wrap leading-snug font-medium">{invoice.adminNote}</p>
          </div>
        )}

        {/* Inline editor for (note %) */}
        {allowEditInvoicesAndNotes && isNoteEditing && onUpdateAdminNote && (
          <div className="mt-1.5 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-950/50 border border-amber-300 dark:border-amber-800/60 space-y-2 animate-fadeIn">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                note % (Employés & Transport)
              </span>
              <button
                type="button"
                onClick={() => setIsNoteEditing(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Ex: Employé 10% (500 DA), Transport 400 DA..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-[11px] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setIsNoteEditing(false)}
                className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateAdminNote(invoice.id, noteDraft);
                  setIsNoteEditing(false);
                }}
                className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer transition"
              >
                <Check className="w-3 h-3" />
                <span>Enregistrer</span>
              </button>
            </div>
          </div>
        )}

        {isExpanded && (
          <div className="mt-1 bg-zinc-50/40 dark:bg-zinc-950/25 p-2 rounded-lg border border-zinc-100 dark:border-zinc-805 divide-y divide-zinc-100/60 dark:divide-zinc-800/40">
            {invoice.items.map((item, idx) => (
              <div key={item.id ?? idx} className="py-1 flex justify-between items-center text-[11px] text-zinc-700 dark:text-zinc-400">
                <div className="space-y-0.5 pr-2 truncate">
                  <p className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">{item.name}</p>
                  <p className="text-[10px] text-zinc-400 font-mono">
                    {item.qty} x {formatDZD(item.price)}
                    {typeof item.purchasePrice === 'number' && item.purchasePrice > 0 && (
                      <span className="ml-2 text-blue-600 dark:text-blue-400">
                        • Achat: {formatDZD(item.purchasePrice)}/u ({formatDZD(item.purchasePrice * item.qty)})
                      </span>
                    )}
                  </p>
                </div>
                <span className="font-bold text-zinc-900 dark:text-zinc-200 font-mono shrink-0">
                  {formatDZD(item.price * item.qty)}
                </span>
              </div>
            ))}
            
            {invoice.discount ? (
              <div className="py-1 flex justify-between items-center text-[11px] text-zinc-500 font-medium">
                <span>Remise</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">-{formatDZD(invoice.discount)}</span>
              </div>
            ) : null}
            
            <div className="py-1.5 flex justify-between items-center text-[11px] font-black text-zinc-900 dark:text-zinc-100 border-t border-zinc-100 dark:border-zinc-800 mt-1">
              <span>Total</span>
              <span className="font-mono text-amber-600 dark:text-amber-400">{formatDZD(totalAmount)}</span>
            </div>

            {invoice.photoUrl && (
              <div className="py-1.5 flex items-center justify-between text-[11px] border-t border-zinc-100 dark:border-zinc-800/80">
                <span className="text-zinc-500 font-semibold flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                  <span>Photo de la facture :</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsPhotoOpen(true);
                  }}
                  className="text-amber-600 dark:text-amber-400 font-bold hover:underline cursor-pointer flex items-center gap-1 text-[11px]"
                >
                  <span>Afficher la photo</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Photo Viewer Modal */}
      <PhotoModal
        isOpen={isPhotoOpen}
        onClose={() => setIsPhotoOpen(false)}
        photoUrl={invoice.photoUrl}
        title={`Facture ${invoice.invoiceNumber} • ${invoice.clientName}`}
      />
    </div>
  );
}

export default React.memo(InvoiceCard);
