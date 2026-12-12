import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useLiveQuery } from './hooks/useLiveQuery';
import {
  db,
  seedInitialData,
  executeCompleteSale,
  deleteInvoiceTransaction,
  executeEditInvoiceTransaction,
  clearAllInventory,
} from './services/db';

import LoginPage from './components/LoginPage';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import POS from './components/POS';
import Inventory from './components/Inventory';
import Purchases from './components/Purchases';
import Suppliers from './components/Suppliers';
import Customers from './components/Customers';
import Debts from './components/Debts';
import Reports from './components/Reports';
import Expenses from './components/Expenses';
import Settings from './components/Settings';
import PrintReceiptModal from './components/PrintReceiptModal';

function AuthenticatedWorkspace({ darkMode, setDarkMode, user, onSignOut }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [printModalSale, setPrintModalSale] = useState(null);

  // Initialize DB seed on mount (only if cloud DB is completely empty)
  useEffect(() => {
    seedInitialData().catch((err) => console.error('Cloud DB seed check error:', err));
  }, []);

  // Reactive Cloud Live Queries for all tables
  const products = useLiveQuery(() => db.products.toArray()) || [];
  const suppliers = useLiveQuery(() => db.suppliers.toArray()) || [];
  const customers = useLiveQuery(() => db.customers.toArray()) || [];
  const invoices = useLiveQuery(() => db.invoices.orderBy('timestamp').reverse().toArray()) || [];
  const sales = useLiveQuery(() => db.sales.orderBy('timestamp').reverse().toArray()) || [];
  const expenses = useLiveQuery(() => db.expenses.orderBy('timestamp').reverse().toArray()) || [];
  const debtPayments = useLiveQuery(() => db.debtPayments.toArray()) || [];
  const settingsObj = useLiveQuery(() => db.settings.get(1)) || {};

  // Count low stock items for alert badge
  const lowStockCount = products.filter((p) => p.quantity <= (p.minStock || 5)).length;

  // DB Handlers - Products
  const handleAddProduct = async (productData) => {
    await db.products.add(productData);
  };

  const handleBulkAddProducts = async (productsArray) => {
    await db.products.bulkAdd(productsArray);
  };

  const handleUpdateProduct = async (id, updatedFields) => {
    await db.products.update(id, updatedFields);
  };

  const handleDeleteProduct = async (id) => {
    await db.products.delete(id);
  };

  const handleClearAllInventory = async () => {
    await clearAllInventory();
  };

  // DB Handlers - Suppliers
  const handleAddSupplier = async (suppData) => {
    const suppId = await db.suppliers.add(suppData);
    return suppId;
  };

  const handleUpdateSupplier = async (id, updatedFields) => {
    await db.suppliers.update(id, updatedFields);

    if (updatedFields.name) {
      const linkedProducts = await db.products.where('supplierId').equals(id).toArray();
      for (const p of linkedProducts) {
        await db.products.update(p.id, { supplierName: updatedFields.name });
      }
    }
  };

  const handleDeleteSupplier = async (id) => {
    await db.suppliers.delete(id);
  };

  const handleReassignProductsSupplier = async (oldSupplierId, targetSupplierId) => {
    const targetSupp = suppliers.find((s) => s.id === targetSupplierId);
    const targetName = targetSupp ? targetSupp.name : 'غير محدد';

    const linkedProducts = await db.products.where('supplierId').equals(oldSupplierId).toArray();
    for (const p of linkedProducts) {
      await db.products.update(p.id, {
        supplierId: targetSupplierId || null,
        supplierName: targetName,
      });
    }
  };

  // DB Handlers - Customers
  const handleAddCustomer = async (custData) => {
    const custId = await db.customers.add(custData);
    return custId;
  };

  const handleUpdateCustomer = async (id, updatedFields) => {
    await db.customers.update(id, updatedFields);
  };

  const handleDeleteCustomer = async (id) => {
    await db.customers.delete(id);
  };

  // Execute Complete Sale Callback
  const handleCompleteSale = async (saleInvoiceData) => {
    try {
      const result = await executeCompleteSale(saleInvoiceData);
      return result;
    } catch (err) {
      console.error('Complete Sale Failed:', err);
      alert(`فشلت عملية حفظ الفاتورة: ${err.message}`);
      throw err;
    }
  };

  // Delete Invoice Transaction Handler
  const handleDeleteInvoice = async (invoiceId) => {
    try {
      await deleteInvoiceTransaction(invoiceId);
    } catch (err) {
      console.error('Delete Invoice Failed:', err);
      alert(`فشلت عملية حذف الفاتورة: ${err.message}`);
      throw err;
    }
  };

  // Edit Invoice Transaction Handler
  const handleEditInvoice = async (payload) => {
    try {
      const result = await executeEditInvoiceTransaction(payload);
      return result;
    } catch (err) {
      console.error('Edit Invoice Failed:', err);
      throw err;
    }
  };

  // DB Handlers - Expenses
  const handleAddExpense = async (expenseData) => {
    const id = await db.expenses.add(expenseData);
    return id;
  };

  const handleUpdateExpense = async (id, updatedFields) => {
    await db.expenses.update(id, updatedFields);
  };

  const handleDeleteExpense = async (id) => {
    await db.expenses.delete(id);
  };

  const handleAddDebtPayment = async (paymentData) => {
    await db.debtPayments.add(paymentData);
  };

  const handleUpdateSettings = async (newSettings) => {
    await db.settings.put(newSettings);
  };

  return (
    <div
      className={`flex h-screen w-screen overflow-hidden ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Sidebar Navigation */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} darkMode={darkMode} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden w-full">
        <Header
          darkMode={darkMode}
          setDarkMode={setDarkMode}
          storeName={settingsObj.storeName}
          lowStockCount={lowStockCount}
          activeTab={activeTab}
          user={user}
          onSignOut={onSignOut}
        />

        <main className="flex-1 overflow-y-auto relative w-full">
          {activeTab === 'dashboard' && (
            <Dashboard
              sales={invoices.length > 0 ? invoices : sales}
              products={products}
              suppliers={suppliers}
              debtPayments={debtPayments}
              setActiveTab={setActiveTab}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'pos' && (
            <POS
              products={products}
              customers={customers}
              onCompleteSale={handleCompleteSale}
              onOpenPrintModal={(sale) => setPrintModalSale(sale)}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'inventory' && (
            <Inventory
              products={products}
              suppliers={suppliers}
              onAddProduct={handleAddProduct}
              onBulkAddProducts={handleBulkAddProducts}
              onAddSupplier={handleAddSupplier}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
              onClearAllInventory={handleClearAllInventory}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'purchases' && (
            <Purchases
              products={products}
              suppliers={suppliers}
              onAddSupplier={handleAddSupplier}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'suppliers' && (
            <Suppliers
              suppliers={suppliers}
              products={products}
              debtPayments={debtPayments}
              onAddSupplier={handleAddSupplier}
              onUpdateSupplier={handleUpdateSupplier}
              onDeleteSupplier={handleDeleteSupplier}
              onReassignProductsSupplier={handleReassignProductsSupplier}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'customers' && (
            <Customers
              customers={customers}
              sales={invoices.length > 0 ? invoices : sales}
              debtPayments={debtPayments}
              onAddCustomer={handleAddCustomer}
              onUpdateCustomer={handleUpdateCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onAddDebtPayment={handleAddDebtPayment}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'debts' && (
            <Debts
              customers={customers}
              suppliers={suppliers}
              sales={invoices.length > 0 ? invoices : sales}
              debtPayments={debtPayments}
              onAddDebtPayment={handleAddDebtPayment}
              onAddCustomer={handleAddCustomer}
              onAddSupplier={handleAddSupplier}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'expenses' && (
            <Expenses
              expenses={expenses}
              onAddExpense={handleAddExpense}
              onUpdateExpense={handleUpdateExpense}
              onDeleteExpense={handleDeleteExpense}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'reports' && (
            <Reports
              invoices={invoices}
              sales={sales}
              expenses={expenses}
              products={products}
              customers={customers}
              settings={settingsObj}
              onDeleteInvoice={handleDeleteInvoice}
              onEditInvoice={handleEditInvoice}
              onOpenPrintModal={(sale) => setPrintModalSale(sale)}
              darkMode={darkMode}
            />
          )}

          {activeTab === 'settings' && (
            <Settings
              settings={settingsObj}
              onUpdateSettings={handleUpdateSettings}
              darkMode={darkMode}
            />
          )}
        </main>
      </div>

      {/* Print Thermal Receipt Modal */}
      {printModalSale && (
        <PrintReceiptModal
          sale={printModalSale}
          settings={settingsObj}
          onClose={() => setPrintModalSale(null)}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}

function AppRouter() {
  const { user, loading, signOut } = useAuth();
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') !== 'light';
  });

  // Synchronize Dark Mode Class
  useEffect(() => {
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  if (loading) {
    return (
      <div
        className={`h-screen w-screen flex flex-col items-center justify-center gap-3 ${
          darkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-100 text-slate-800'
        }`}
      >
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
        <p className="text-xs font-bold">جاري التحقق من جلسة الدخول السحابية...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage darkMode={darkMode} setDarkMode={setDarkMode} />;
  }

  return (
    <AuthenticatedWorkspace
      darkMode={darkMode}
      setDarkMode={setDarkMode}
      user={user}
      onSignOut={signOut}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
