import React, { useState } from 'react';
import { ShoppingBag, Package, History, Users } from 'lucide-react';
import SalesTab from '../components/store/SalesTab';
import InventoryTab from '../components/store/InventoryTab';
import HistoryTab from '../components/store/HistoryTab';
import EmployeeSummaryTab from '../components/store/EmployeeSummaryTab';

const Store: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'sales' | 'inventory' | 'history' | 'summary'>('sales');

    const tabs = [
        { id: 'sales', label: 'Store / Sales', icon: ShoppingBag },
        { id: 'inventory', label: 'Inventory Management', icon: Package },
        { id: 'history', label: 'Purchase History', icon: History },
        { id: 'summary', label: 'Employee Summary', icon: Users },
    ];

    return (
        <div className="container mx-auto max-w-7xl animate-in fade-in duration-500">
            <div className="flex flex-col gap-6">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-800 tracking-tight">Company Store</h1>
                        <p className="text-gray-500 mt-1">Manage inventory and employee purchases.</p>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="flex p-1 bg-white rounded-xl shadow-sm border border-gray-100 w-full sm:w-fit self-start overflow-x-auto">
                    {tabs.map(tab => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`
                   flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap
                   ${isActive
                                        ? 'bg-sage-50 text-sage-700 shadow-sm ring-1 ring-sage-200'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                                    }
                 `}
                            >
                                <Icon size={18} className={isActive ? 'text-sage-600' : 'text-gray-400'} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Content Area */}
                <div className="mt-2">
                    {activeTab === 'sales' && <SalesTab />}
                    {activeTab === 'inventory' && <InventoryTab />}
                    {activeTab === 'history' && <HistoryTab />}
                    {activeTab === 'summary' && <EmployeeSummaryTab />}
                </div>
            </div>
        </div>
    );
};

export default Store;
