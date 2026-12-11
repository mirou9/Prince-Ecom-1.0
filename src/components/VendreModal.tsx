/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, DollarSign, Info, Tag, TrendingUp, Package } from 'lucide-react';
import { Invoice, OrderItem } from '../types';
import { formatDZD } from '../utils';

interface VendreModalProps {
  isOpen: boolean;
  onClose: () => void;
  preparationInvoices?: Invoice[];
  targetInvoice?: Invoice | null;
  onSubmit: (invoiceId: string, prixVente: number, prixAchat: number, updatedItems?: OrderItem[]) => void;
}

export default function VendreModal({ 
  isOpen, 
  onClose, 
  preparationInvoices = [], 
  targetInvoice = null,
  onSubmit 
}: VendreModalProps) {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [prixVente, setPrixVente] = useState<number | string>(0);
  const [itemPurchasePrices, setItemPurchasePrices] = useState<Record<string, number | string>>({});

  const initFromInvoice = (inv: Invoice | null) => {
    if (!inv) {
      setSelectedInvoiceId('');
      setPrixVente(0);
      setItemPurchasePrices({});
      return;
    }

    setSelectedInvoiceId(inv.id);
    const itemsTotal = inv.items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const total = Math.max(0, itemsTotal - (inv.discount || 0));
    setPrixVente(inv.totalEncaisse ?? total);

    const hasAnyItemPurchase = inv.items.some((it) => typeof it.purchasePrice === 'number');
    const pricesMap: Record<string, number | string> = {};
    inv.items.forEach((it, idx) => {
      const key = it.id || String(idx);
      if (typeof it.purchasePrice === 'number') {
        pricesMap[key] = it.purchasePrice;
      } else if (!hasAnyItemPurchase && inv.items.length === 1 && typeof inv.prixAchat === 'number' && inv.prixAchat > 0) {
        const unitVal = inv.prixAchat / Math.max(1, Number(it.qty) || 1);
        pricesMap[key] = Number.isInteger(unitVal) ? unitVal : Number(unitVal.toFixed(2));
      } else {
        pricesMap[key] = '';
      }
    });
    setItemPurchasePrices(pricesMap);
  };

  useEffect(() => {
    if (isOpen) {
      const inv = targetInvoice || (preparationInvoices.length > 0 ? preparationInvoices[0] : null);
      initFromInvoice(inv);
    }
  }, [isOpen, targetInvoice, preparationInvoices]);

  if (!isOpen) return null;

  const activeInvoice = targetInvoice || preparationInvoices.find(inv => inv.id === selectedInvoiceId);

  const handleSelectInvoice = (id: string) => {
    const inv = preparationInvoices.find(i => i.id === id) || null;
    initFromInvoice(inv);
  };

  const handleItemPurchaseChange = (key: string, value: string) => {
    setItemPurchasePrices((prev) => ({
      ...prev,
      [key]: value === '' ? '' : Math.max(0, Number(value))
    }));
  };

  const totalPrixAchat = activeInvoice
    ? activeInvoice.items.reduce((sum, item, idx) => {
        const key = item.id || String(idx);
        const unitPurchase = Math.max(0, Number(itemPurchasePrices[key]) || 0);
        const qty = Math.max(1, Number(item.qty) || 1);
        return sum + unitPurchase * qty;
      }, 0)
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveInvoiceId = targetInvoice ? targetInvoice.id : selectedInvoiceId;
    if (!effectiveInvoiceId || !activeInvoice) {
      alert('Veuillez sélectionner une facture.');
      return;
    }

    const finalVente = Math.max(0, Number(prixVente) || 0);
    const updatedItems: OrderItem[] = activeInvoice.items.map((item, idx) => {
      const key = item.id || String(idx);
      const unitPurchase = Math.max(0, Number(itemPurchasePrices[key]) || 0);
      return {
        ...item,
        purchasePrice: unitPurchase
      };
    });
    const finalAchat = updatedItems.reduce(
      (sum, item) => sum + (Math.max(0, Number(item.purchasePrice) || 0) * Math.max(1, Number(item.qty) || 1)),
      0
    );

    onSubmit(effectiveInvoiceId, finalVente, finalAchat, updatedItems);
    onClose();
  };

  const venteNum = Math.max(0, Number(prixVente) || 0);
  const achatNum = Math.max(0, totalPrixAchat);
  const benefice = venteNum - achatNum;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Container */}
      <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-100 dark:border-zinc-800 flex flex-col z-10 max-h-[90dvh] overflow-hidden">
        
        {/* Header */}
        <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Paiement • Statut Payé
              </h2>
              <p className="text-xs text-zinc-500">
                Définir le prix d'achat par article vendu et le prix de vente
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="p-1 px-1.5 py-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y">
          {!targetInvoice && preparationInvoices.length === 0 ? (
            <div className="text-center py-8 px-4 bg-zinc-50 dark:bg-zinc-950/40 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800">
              <Info className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">Aucune facture disponible.</p>
              <p className="text-xs text-zinc-400 mt-1">Veuillez d'abord créer une commande.</p>
            </div>
          ) : (
            <>
              {/* Target Invoice display or selection dropdown */}
              {targetInvoice ? (
                <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                      {targetInvoice.invoiceNumber}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                      Passage à Payé
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">
                    Client : <span className="font-semibold">{targetInvoice.clientName}</span> ({targetInvoice.clientPhone})
                  </p>
                  <p className="text-xs text-zinc-500 line-clamp-1">Adresse : {targetInvoice.clientAddress}</p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                    Sélectionner la Facture de vente *
                  </label>
                  <select
                    required
                    value={selectedInvoiceId}
                    onChange={(e) => handleSelectInvoice(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition cursor-pointer"
                  >
                    <option value="">-- Choisir une facture --</option>
                    {preparationInvoices.map((inv) => {
                      const itemsTotal = inv.items.reduce((s, it) => s + (it.price * it.qty), 0);
                      const total = Math.max(0, itemsTotal - (inv.discount || 0));
                      return (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoiceNumber} - {inv.clientName} ({formatDZD(total)})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* TWO REQUIRED AMOUNTS: Prix d'achat par article & Prix de vente */}
              {activeInvoice && (
                <div className="space-y-4 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-150 dark:border-zinc-800/80 animate-fadeIn">
                  
                  {/* 1. Prix d'achat par article vendu */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-blue-500" />
                        <span>Prix d'achat par article vendu *</span>
                      </label>
                      <span className="text-[11px] font-black font-mono text-blue-600 dark:text-blue-400">
                        Total : {formatDZD(totalPrixAchat)}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {activeInvoice.items.map((item, idx) => {
                        const key = item.id || String(idx);
                        const qty = Math.max(1, Number(item.qty) || 1);
                        const rawVal = itemPurchasePrices[key] ?? '';
                        const unitPurchase = Math.max(0, Number(rawVal) || 0);
                        const itemSubtotalPurchase = unitPurchase * qty;
                        return (
                          <div
                            key={key}
                            className="p-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Package className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate">
                                  {item.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono font-bold text-zinc-500 shrink-0">
                                {qty} x Vente: {formatDZD(item.price)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="relative flex-1">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  placeholder="Prix d'achat unitaire (0)"
                                  value={rawVal}
                                  onChange={(e) => handleItemPurchaseChange(key, e.target.value)}
                                  className="w-full pl-3 pr-14 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-bold font-mono text-xs text-right focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                                />
                                <span className="absolute right-2.5 top-1.5 text-[10px] font-bold text-zinc-400">
                                  DA / u
                                </span>
                              </div>
                              <span className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0 min-w-[85px] text-right">
                                {formatDZD(itemSubtotalPurchase)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {activeInvoice.items.length > 1 &&
                      typeof activeInvoice.prixAchat === 'number' &&
                      activeInvoice.prixAchat > 0 &&
                      activeInvoice.items.every((it) => typeof it.purchasePrice !== 'number') && (
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                          Ancien total d'achat enregistré : {formatDZD(activeInvoice.prixAchat)} — veuillez répartir par article.
                        </p>
                    )}
                  </div>

                  {/* 2. Prix de vente */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Prix de vente (DA) *</span>
                      </span>
                      <span className="text-[10px] text-zinc-400 lowercase font-normal">total encaissé</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        required
                        placeholder="0"
                        value={prixVente}
                        onChange={(e) => setPrixVente(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                        className="w-full pl-4 pr-16 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-bold font-mono text-base text-right focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
                      />
                      <span className="absolute right-3.5 top-3 text-[11px] font-extrabold text-zinc-400">DZD (DA)</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 mt-1">Montant total reçu pour la vente.</p>
                  </div>

                  {/* Live Marge / Bénéfice Summary */}
                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-zinc-500">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Bénéfice estimé :</span>
                    </div>
                    <span className={`font-black font-mono text-sm ${benefice >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                      {formatDZD(benefice)}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Action Footer */}
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-4 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-800/40 hover:bg-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-xl transition cursor-pointer"
            >
              Annuler
            </button>
            {(targetInvoice || (preparationInvoices.length > 0 && selectedInvoiceId)) && (
              <button
                type="submit"
                className="px-5 py-2.5 sm:py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-lg shadow-emerald-500/15 cursor-pointer transition flex items-center gap-1.5"
              >
                <span>Confirmer le statut Payé</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
