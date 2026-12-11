/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Invoice } from './types';

const normalizeSearchText = (value: string): string => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

export interface SearchInvoicesOptions {
  includeAdminNote?: boolean;
}

/**
 * Perform a multi-term, accent- and case-insensitive search across client info,
 * address, items, delivery notes, admin notes (when authorized), invoice number,
 * driver, and handler.
 */
export function fuzzySearchInvoices(
  invoices: Invoice[],
  query: string,
  options: SearchInvoicesOptions = {}
): Invoice[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return invoices;

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return invoices;

  const includeAdminNote = options.includeAdminNote ?? false;

  return invoices.filter(invoice => {
    const itemTokens = (invoice.items || [])
      .map(item => `${item.name || ''} ${item.qty ?? ''} ${item.price ?? ''}`)
      .join(' ');
    const compactPhone = (invoice.clientPhone || '').replace(/\s+/g, '');

    const combinedFields = [
      invoice.invoiceNumber || '',
      invoice.clientName || '',
      invoice.clientPhone || '',
      compactPhone,
      invoice.clientAddress || '',
      itemTokens,
      invoice.livreur || '',
      invoice.deliveryNote || '',
      includeAdminNote ? (invoice.adminNote || '') : '',
      invoice.treatedByName || '',
      invoice.treatedBy || '',
      invoice.status || ''
    ].join(' ');

    const normalizedTarget = normalizeSearchText(combinedFields);
    return terms.every(term => normalizedTarget.includes(term));
  });
}

/**
 * Format currency nicely as DZD (Dinar Algérien)
 */
export function formatDZD(amount: number): string {
  // Algerian format: e.g. "12 500,00 DA" or "12 500 DA"
  return new Intl.NumberFormat('fr-DZ', {
    style: 'currency',
    currency: 'DZD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount).replace('DZD', 'DA');
}

/**
 * Compress an image file to a lightweight data URL JPEG for instant storage and display.
 */
export function compressImageFile(file: File, maxWidth = 1000, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxWidth) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}
