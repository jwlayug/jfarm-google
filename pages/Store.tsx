import React, { useState } from 'react';
import { ShoppingBag, Package, History, Users } from 'lucide-react';
import SalesTab from '../components/store/SalesTab';
import InventoryTab from '../components/store/InventoryTab';
import HistoryTab from '../components/store/HistoryTab';
import EmployeeSummaryTab from '../components/store/EmployeeSummaryTab';

const Store: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'sales' | 'inventory' | 'history' | 'summary'>('sales');

    const tabs = [
        { id: 'sales', label: 'Sales', icon: ShoppingBag },
        { id: 'inventory', label: 'Inventory', icon: Package },
        { id: 'history', label: 'History', icon: History },
        { id: 'summary', label: 'Accounts', icon: Users },
    ] as const;

    return (
        <div className="max-w-7xl mx-auto space-y-5 animate-in fade-in duration-300">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Company Store</h1>
                <p className="text-sage-500 text-sm mt-0.5">
                    Manage sales, inventory, purchase history, and employee accounts.
                </p>
            </div>

            {/* Minimalist Segmented Tab Navigation */}
            <div className="overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0">
                <div className="bg-sage-100/70 p-1 rounded-xl border border-sage-200/50 inline-flex w-full md:w-auto min-w-max">
                    {tabs.map(tab => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                                    isActive
                                        ? 'bg-white text-sage-900 shadow-sm'
                                        : 'text-sage-500 hover:text-sage-800'
                                }`}
                            >
                                <Icon size={15} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Tab Content */}
            <div>
                {activeTab === 'sales' && <SalesTab />}
                {activeTab === 'inventory' && <InventoryTab />}
                {activeTab === 'history' && <HistoryTab />}
                {activeTab === 'summary' && <EmployeeSummaryTab />}
            </div>
        </div>
    );
};

export default Store;
