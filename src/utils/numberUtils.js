/**
 * Utility functions for unifying numbers and currency formatting
 * across the entire application using English/Western numerals (0-9).
 */

/**
 * Format a number using Western Arabic (Latin) digits (0-9) with thousands separators.
 * @param {number|string} val - Number to format
 * @param {object} options - Intl.NumberFormat options
 * @returns {string} Formatted number string (e.g. "1,250")
 */
export function formatNumber(val, options = {}) {
  const num = Number(val);
  if (isNaN(num)) return '0';
  return num.toLocaleString('en-US', options);
}

/**
 * Format an amount in Iraqi Dinars (IQD) with Western numerals.
 * @param {number|string} val - Amount in IQD
 * @returns {string} Formatted string (e.g. "15,000 د.ع")
 */
export function formatIQD(val) {
  const num = Math.round(Number(val) || 0);
  return `${num.toLocaleString('en-US')} د.ع`;
}

/**
 * Format an amount in USD ($) with 2 decimal places and Western numerals.
 * @param {number|string} val - Amount in USD
 * @returns {string} Formatted string (e.g. "$12.50")
 */
export function formatUSD(val) {
  const num = Number(val) || 0;
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Format an amount according to currency code ('IQD' or 'USD').
 * @param {number|string} val - Amount
 * @param {string} currency - 'IQD' | 'USD'
 * @returns {string} Formatted string
 */
export function formatMoney(val, currency = 'IQD') {
  if (currency === 'USD') {
    return formatUSD(val);
  }
  return formatIQD(val);
}

/**
 * Ensures any number or date string is converted to English digits
 * @param {string|number} str 
 * @returns {string}
 */
export function toEnglishDigits(str) {
  if (str === null || str === undefined) return '';
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const persianNumerals = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  
  let s = String(str);
  for (let i = 0; i < 10; i++) {
    s = s.replaceAll(arabicNumerals[i], String(i)).replaceAll(persianNumerals[i], String(i));
  }
  return s;
}
