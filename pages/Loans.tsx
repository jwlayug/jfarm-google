import React, { useState, useMemo } from 'react';
import { Landmark, Plus, Eye, Edit2, Trash2, RefreshCw, Loader2, TrendingUp, CircleDollarSign, Calendar, FileText } from 'lucide-react';
import { Loan } from '../types';
import { useFarmData } from '../context/FarmContext';
import * as LoanService from '../services/loanService';
import LoanModal from '../components/modals/LoanModal';
import LoanDetailsModal from '../components/modals/LoanDetailsModal';
import LoanRenewalModal from '../components/modals/LoanRenewalModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import LoanExportModal from '../components/modals/LoanExportModal';

const Loans: React.FC = () => {
  const { loans, isLoading, activeFarmId, permissions } = useFarmData();

  // Modal States
  const [activeTab, setActiveTab] = useState<'active' | 'paid'>('active');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  // Store ID instead of object to ensure real-time updates via context lookups
  const [viewingLoanId, setViewingLoanId] = useState<string | null>(null);

  const [isRenewalModalOpen, setIsRenewalModalOpen] = useState(false);
  const [renewingLoan, setRenewingLoan] = useState<Loan | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [loanToDelete, setLoanToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Derived State: Find the live loan object from the context array
  // This ensures that when 'loans' context updates (e.g. after payment), this object updates immediately.
  const viewingLoan = useMemo(() =>
    loans.find(l => l.id === viewingLoanId) || null,
    [loans, viewingLoanId]);

  // Actions
  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingLoan(null);
    setIsAddModalOpen(true);
  };

  const handleEdit = (e: React.MouseEvent, loan: Loan) => {
    e.preventDefault();
    e.stopPropagation();
    if (!permissions.canEdit) return;
    setEditingLoan(loan);
    setIsAddModalOpen(true);
  };

  const handleView = (loan: Loan) => {
    setViewingLoanId(loan.id);
    setIsDetailsModalOpen(true);
  };

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!permissions.canDelete) return;
    setLoanToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!loanToDelete) return;

    setIsDeleting(true);
    try {
      await LoanService.deleteLoan(loanToDelete, activeFarmId);
      setIsDeleteModalOpen(false);
      setLoanToDelete(null);
    } catch (error: any) {
      alert(`Failed to delete loan. Error: ${error.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenRenewal = (e: React.MouseEvent, loan: Loan) => {
    e.preventDefault();
    e.stopPropagation();
    if (!permissions.canEdit) return;
    setRenewingLoan(loan);
    setIsRenewalModalOpen(true);
  };

  const handleRenewSubmit = async (id: string, newDueDate: string, paymentAmount: number) => {
    await LoanService.renewLoan(id, newDueDate, paymentAmount, activeFarmId);
  };

  const handleSaveLoan = async (loanData: Omit<Loan, 'id' | 'payments' | 'usages' | 'createdAt' | 'updatedAt'>) => {
    if (editingLoan) {
      await LoanService.updateLoan(editingLoan.id, loanData, activeFarmId);
    } else {
      await LoanService.addLoan(loanData, activeFarmId);
    }
  };

  // Summaries
  const totalLoans = loans.length;
  const activeLoans = loans.filter(l => !l.paid).length;
  const totalActiveBalance = loans.reduce((sum, l) => sum + l.remainingBalance, 0);

  const filteredLoans = useMemo(() => {
    return loans.filter(loan => {
      if (activeTab === 'active') return !loan.paid;
      return loan.paid;
    });
  }, [loans, activeTab]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Loans</h1>
          <p className="text-sage-500 text-sm">Manage loans and payments</p>
        </div>
        <div className="flex gap-2">
          {loans.length > 0 && (
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm font-medium"
            >
              <FileText size={18} /> Download
            </button>
          )}
          {permissions.canCreate && (
            <button
              onClick={handleAdd}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm font-medium"
            >
              <Plus size={18} /> Add Loan
            </button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-indigo-500 to-blue-600 p-6 rounded-2xl text-white shadow-lg relative overflow-hidden group">
          <div className="relative z-10">
            <p className="text-blue-100 text-sm font-medium mb-1">Total Loans</p>
            <p className="text-4xl font-bold tracking-tight">{totalLoans}</p>
          </div>
          <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity transform group-hover:scale-110 duration-500">
            <Landmark size={80} />
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-400 to-orange-500 p-6 rounded-2xl text-white shadow-lg relative overflow-hidden group">
          <div className="relative z-10">
            <p className="text-amber-100 text-sm font-medium mb-1">Active Loans</p>
            <p className="text-4xl font-bold tracking-tight">{activeLoans}</p>
          </div>
          <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity transform group-hover:scale-110 duration-500">
            <TrendingUp size={80} />
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-500 to-pink-600 p-6 rounded-2xl text-white shadow-lg relative overflow-hidden group">
          <div className="relative z-10">
            <p className="text-rose-100 text-sm font-medium mb-1">Total Active Balance</p>
            <p className="text-4xl font-bold tracking-tight">₱{totalActiveBalance.toLocaleString()}</p>
          </div>
          <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity transform group-hover:scale-110 duration-500">
            <CircleDollarSign size={80} />
          </div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white p-2 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex space-x-1 bg-slate-100 p-1.5 rounded-xl w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('active')}
            className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${activeTab === 'active'
              ? 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'
              : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
          >
            Active Loans
          </button>
          <button
            onClick={() => setActiveTab('paid')}
            className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${activeTab === 'paid'
              ? 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200'
              : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
              }`}
          >
            Paid History
          </button>
        </div>
        {/* Placeholder for future filters or search if needed */}
      </div>

      {/* Loan List */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
            <p className="text-slate-400 text-sm">Loading loans...</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredLoans.map((loan) => {
            const percentPaid = loan.totalAmount > 0
              ? Math.min(100, Math.round((loan.totalPaidLifetime / loan.totalAmount) * 100))
              : 0;

            return (
              <div
                key={loan.id}
                onClick={() => handleView(loan)}
                className="group bg-white rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-indigo-100 transition-all duration-300 relative overflow-hidden cursor-pointer"
              >
                {/* Status Strip */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${loan.paid ? 'bg-emerald-500' : 'bg-amber-500'}`} />

                <div className="p-6">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-xl font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                          {loan.description}
                        </h3>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${loan.paid
                          ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                          : 'bg-amber-50 text-amber-600 border-amber-100'
                          }`}>
                          {loan.paid ? 'Paid Off' : 'Active'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-400 text-xs">
                        <Calendar size={14} />
                        <span>Due: {loan.dueDate}</span>
                      </div>
                    </div>

                    {/* Actions Top Right */}
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {permissions.canEdit && !loan.paid && (
                        <>
                          <button
                            onClick={(e) => handleEdit(e, loan)}
                            className="p-2 bg-slate-50 text-slate-500 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                            title="Edit"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={(e) => handleOpenRenewal(e, loan)}
                            className="p-2 bg-slate-50 text-slate-500 rounded-lg hover:bg-amber-50 hover:text-amber-600 transition-colors"
                            title="Renew"
                          >
                            <RefreshCw size={16} />
                          </button>
                        </>
                      )}
                      {permissions.canDelete && (
                        <button
                          onClick={(e) => handleDeleteClick(e, loan.id)}
                          className="p-2 bg-slate-50 text-slate-500 rounded-lg hover:bg-red-50 hover:text-red-600 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Section */}
                  <div className="mb-6">
                    <div className="flex justify-between text-xs font-semibold text-slate-500 mb-2">
                      <span>Progress</span>
                      <span>{percentPaid}% Paid</span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ease-out ${loan.paid ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-400 to-orange-500'}`}
                        style={{ width: `${percentPaid}%` }}
                      />
                    </div>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">Total</p>
                      <p className="text-sm font-bold text-slate-700">₱{loan.totalAmount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">Paid (All)</p>
                      <p className="text-sm font-bold text-emerald-600">₱{loan.totalPaidLifetime.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">Balance</p>
                      <p className={`text-sm font-bold ${loan.remainingBalance > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                        ₱{loan.remainingBalance.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex justify-between items-center group-hover:bg-indigo-50/30 transition-colors">
                  <div className="text-xs text-slate-400 font-medium">
                    Last update: {new Date(loan.updatedAt || Date.now()).toLocaleDateString()}
                  </div>
                  <span className="text-xs font-bold text-indigo-600 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    View Details <Eye size={14} />
                  </span>
                </div>
              </div>
            );
          })}

          {filteredLoans.length === 0 && (
            <div className="col-span-full py-24 flex flex-col items-center justify-center text-center border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50">
              <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                <Landmark size={32} className="text-slate-300" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-1">No {activeTab} loans found</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto">
                {activeTab === 'active'
                  ? "Great job! You don't have any pending loans at the moment."
                  : "No payment history found."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <LoanModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveLoan}
        initialData={editingLoan}
      />

      {/* Use key to force re-render if data updates, preventing stale state */}
      <LoanDetailsModal
        key={viewingLoan?.updatedAt || viewingLoanId}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        loan={viewingLoan}
        onUpdate={() => { }} // Context handles the update
      />

      <LoanRenewalModal
        isOpen={isRenewalModalOpen}
        onClose={() => setIsRenewalModalOpen(false)}
        loan={renewingLoan}
        onRenew={handleRenewSubmit}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Loan"
        message="Are you sure you want to delete this loan? This will also delete all related payment and usage records. This action cannot be undone."
        isLoading={isDeleting}
      />

      <LoanExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        loans={loans}
        farmName={activeFarmId === 'ROOT' ? 'Main Farm' : undefined}
      />
    </div>
  );
};

export default Loans;