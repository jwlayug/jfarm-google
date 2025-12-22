import React, { useState } from 'react';
import { Plus, MoreHorizontal, User, Trash2, Edit2, Loader2, ChevronUp, ChevronDown } from 'lucide-react';
import { useFarmData } from '../context/FarmContext'; // Context Hook
import { Employee } from '../types';
import EmployeeModal from '../components/modals/EmployeeModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';

const Employees: React.FC = () => {
  // Access Global State & Services
  const { employees, isLoading, services, permissions } = useFarmData();
  
  // Local UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Handlers
  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingEmployee(null);
    setIsModalOpen(true);
  };

  const handleEdit = (employee: Employee) => {
    if (!permissions.canEdit) return;
    setEditingEmployee(employee);
    setIsModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDeleteClick = (id: string) => {
    if (!permissions.canDelete) return;
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
    setActiveMenuId(null);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsActionLoading(true);
    try {
      await services.employees.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      console.error("Delete failed", error);
      alert("Failed to delete employee");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSave = async (employeeData: Omit<Employee, 'id'>) => {
    setIsActionLoading(true);
    try {
      if (editingEmployee) {
        await services.employees.update(editingEmployee.id, employeeData);
      } else {
        await services.employees.add(employeeData);
      }
    } catch (error) {
        console.error("Save failed", error);
        alert("Failed to save employee");
    } finally {
        setIsActionLoading(false);
    }
  };

  // Filter Logic
  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pagination Logic
  const totalPages = Math.ceil(filteredEmployees.length / entriesPerPage);
  const indexOfLastItem = currentPage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredEmployees.slice(indexOfFirstItem, indexOfLastItem);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
        setCurrentPage(page);
    }
  };

  return (
    <div className="space-y-6" onClick={() => setActiveMenuId(null)}>
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Employees</h1>
          <p className="text-sage-500 text-sm">Manage your drivers and staff.</p>
        </div>
        {permissions.canCreate && (
            <button 
            onClick={handleAdd}
            className="bg-sage-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-sage-700 transition-colors shadow-sm"
            >
            <Plus size={18} /> Add Employee
            </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-visible">
        {/* Controls Header */}
        <div className="p-4 border-b border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-sage-600">
                <span>Show</span>
                <select 
                    value={entriesPerPage}
                    onChange={(e) => { setEntriesPerPage(Number(e.target.value)); setCurrentPage(1); }}
                    className="bg-sage-50 border border-sage-200 rounded px-2 py-1 focus:outline-none focus:border-sage-400 text-sage-700 text-xs"
                >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                </select>
                <span>entries</span>
            </div>
            <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400 font-medium text-xs">Search:</span>
                <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    className="pl-16 pr-4 py-1.5 border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400 w-full sm:w-64"
                />
            </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-500">
            <Loader2 size={32} className="animate-spin mb-2 text-sage-400" />
            <p>Loading employees...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                <tr className="bg-sage-50 border-b border-sage-200 text-xs font-bold text-sage-600 uppercase tracking-wider">
                    <th className="px-6 py-4 cursor-pointer hover:text-sage-800 group">
                        <div className="flex items-center justify-between">
                            Name
                            <div className="flex flex-col opacity-50 group-hover:opacity-100"><ChevronUp size={8} /><ChevronDown size={8} className="-mt-1"/></div>
                        </div>
                    </th>
                    <th className="px-6 py-4 cursor-pointer hover:text-sage-800 group">
                        <div className="flex items-center justify-between">
                            Type
                            <div className="flex flex-col opacity-50 group-hover:opacity-100"><ChevronUp size={8} /><ChevronDown size={8} className="-mt-1"/></div>
                        </div>
                    </th>
                    <th className="px-6 py-4">ID</th>
                    {permissions.canEdit && <th className="px-6 py-4 text-right">Actions</th>}
                </tr>
                </thead>
                <tbody className="divide-y divide-sage-100">
                {currentItems.length > 0 ? currentItems.map((emp) => (
                    <tr key={emp.id} className="hover:bg-sage-50 transition-colors group relative">
                    <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-sage-200 rounded-full flex items-center justify-center text-sage-700">
                            <User size={16} />
                        </div>
                        <span className="font-medium text-sage-800 text-sm">{emp.name}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-xs font-medium
                        ${emp.type === 'Driver' ? 'bg-blue-50 text-blue-600' : 
                            emp.type === 'Staff' ? 'bg-purple-50 text-purple-600' : 
                            emp.type === 'Resigned' ? 'bg-gray-100 text-gray-600' :
                            'bg-amber-50 text-amber-600'}`}>
                        {emp.type}
                        </span>
                    </td>
                    <td className="px-6 py-4 text-sage-500 text-xs font-mono">{emp.id}</td>
                    {permissions.canEdit && (
                        <td className="px-6 py-4 text-right relative">
                            <div className="relative inline-block">
                            <button 
                                onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId(activeMenuId === emp.id ? null : emp.id);
                                }}
                                className="text-sage-400 hover:text-sage-600 p-1 rounded-md hover:bg-sage-100 transition-colors"
                            >
                                <MoreHorizontal size={20} />
                            </button>

                            {/* Dropdown Menu */}
                            {activeMenuId === emp.id && (
                                <div className="absolute right-8 top-0 mt-0 w-48 bg-white rounded-lg shadow-lg border border-sage-100 z-20 overflow-hidden animate-in fade-in zoom-in-95 duration-100 origin-top-right">
                                <button 
                                    onClick={(e) => { e.stopPropagation(); handleEdit(emp); }}
                                    className="w-full text-left px-4 py-3 text-sm text-sage-700 hover:bg-sage-50 flex items-center gap-2"
                                >
                                    <Edit2 size={14} /> Edit Details
                                </button>
                                {permissions.canDelete && (
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); handleDeleteClick(emp.id); }}
                                        className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-sage-50"
                                    >
                                        <Trash2 size={14} /> Delete Employee
                                    </button>
                                )}
                                </div>
                            )}
                            </div>
                        </td>
                    )}
                    </tr>
                )) : (
                    <tr>
                    <td colSpan={permissions.canEdit ? 4 : 3} className="px-6 py-12 text-center text-sage-400">
                        No employees found.
                    </td>
                    </tr>
                )}
                </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="p-4 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-sage-500">
            <div>
                Showing {filteredEmployees.length > 0 ? indexOfFirstItem + 1 : 0} to {Math.min(indexOfLastItem, filteredEmployees.length)} of {filteredEmployees.length} entries
            </div>
            <div className="flex gap-1">
                <button 
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Previous
                </button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <button 
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`px-3 py-1 border rounded text-xs ${currentPage === page ? 'bg-sage-600 text-white border-sage-600' : 'border-sage-200 hover:bg-sage-50'}`}
                    >
                        {page}
                    </button>
                ))}

                <button 
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages || totalPages === 0}
                    className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Next
                </button>
            </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <EmployeeModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSave={handleSave}
        initialData={editingEmployee}
      />

      <DeleteConfirmationModal 
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Employee"
        message="Are you sure you want to delete this employee? This action cannot be undone."
        isLoading={isActionLoading}
      />
    </div>
  );
};

export default Employees;